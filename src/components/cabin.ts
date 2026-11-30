"use client";
/**
 * Gapless cabin audio engine for WANDERMIN.
 *
 * Why Web Audio API + silent `<audio>` anchor instead of `<audio loop>`?
 * 1. Compressed files (.m4a/.mp3) have encoder padding at start/end, and HTMLAudioElement.loop
 *    briefly drops audio when seeking back to 0 — causing an audible gap every 64 seconds.
 * 2. Here, the decoded cabin buffer has edge silence trimmed and its tail crossfaded into its head
 *    using an equal-power cosine/sine curve, then loops sample-accurately in AudioBufferSourceNode
 *    (0 ms gap, zero clicks).
 * 3. While decoding (or if offline without cache), a warm procedural cabin-hum buffer starts
 *    instantly so playback begins with zero delay and crossfades into the full cabin recording.
 * 4. A separate 4-second all-zero silent WAV <audio> element anchors OS Media Session lock-screen
 *    controls and screen-off `timeupdate` events without adding any gap or audible artifact.
 */

let anchor: HTMLAudioElement | null = null;
let chime: HTMLAudioElement | null = null;
let silentUrl: string | null = null;

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let activeGain: GainNode | null = null;
let decodedLoop: AudioBuffer | null = null;
let proceduralLoop: AudioBuffer | null = null;
let decodePromise: Promise<AudioBuffer | null> | null = null;

let wantPlaying = false;
let targetVolume = 0.6;
let suppressAnchorPause = false;
let playbackSeq = 0;

const pick = (name: string) => {
  const probe = document.createElement("audio");
  return probe.canPlayType("audio/mp4; codecs=mp4a.40.2") ? `/audio/${name}.m4a` : `/audio/${name}.mp3`;
};

/** Generate a tiny 4-second pure-silence PCM WAV blob URL for the Media Session anchor. */
function getSilentWavUrl(): string | null {
  if (typeof window === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) {
    return null;
  }
  if (silentUrl) return silentUrl;
  const sampleRate = 8000;
  const seconds = 4;
  const numSamples = sampleRate * seconds;
  const dataBytes = numSamples * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const str = (off: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  str(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true); // PCM
  v.setUint16(20, 1, true); // linear PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, dataBytes, true);
  silentUrl = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  return silentUrl;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, ctx.currentTime);
    masterGain.connect(ctx.destination);
    return ctx;
  } catch {
    ctx = null;
    masterGain = null;
    return null;
  }
}

/** Trim leading/trailing near-silence and apply an equal-power loop crossfade. */
function makeSeamlessLoop(ac: AudioContext, raw: AudioBuffer): AudioBuffer {
  const sr = raw.sampleRate;
  const channels = raw.numberOfChannels;
  const len = raw.length;
  const thresh = 0.0015;
  const maxTrim = Math.min(Math.floor(sr * 0.6), Math.floor(len * 0.1));

  let start = 0;
  while (start < maxTrim) {
    let peak = 0;
    for (let ch = 0; ch < channels; ch++) peak = Math.max(peak, Math.abs(raw.getChannelData(ch)[start]!));
    if (peak > thresh) break;
    start++;
  }
  let end = len - 1;
  while (end > len - maxTrim && end > start + sr * 2) {
    let peak = 0;
    for (let ch = 0; ch < channels; ch++) peak = Math.max(peak, Math.abs(raw.getChannelData(ch)[end]!));
    if (peak > thresh) break;
    end--;
  }

  const trimmedLen = end - start + 1;
  const fade = Math.min(Math.floor(sr * 1.8), Math.floor(trimmedLen / 4));
  if (fade < 64 || trimmedLen <= fade * 2) return raw;

  const outLen = trimmedLen - fade;
  const out = ac.createBuffer(channels, outLen, sr);
  for (let ch = 0; ch < channels; ch++) {
    const src = raw.getChannelData(ch);
    const dst = out.getChannelData(ch);
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      const inGain = Math.sin(t * Math.PI * 0.5);
      const outGain = Math.cos(t * Math.PI * 0.5);
      dst[i] = src[start + i]! * inGain + src[start + outLen + i]! * outGain;
    }
    for (let i = fade; i < outLen; i++) {
      dst[i] = src[start + i]!;
    }
  }
  return out;
}

/**
 * Warm procedural cabin hum (filtered brown/pink noise + gentle twin-engine fundamental),
 * pre-crossfaded for instant zero-latency start and offline resilience.
 */
function getProceduralLoop(ac: AudioContext): AudioBuffer {
  if (proceduralLoop && proceduralLoop.sampleRate === ac.sampleRate) return proceduralLoop;
  const sr = ac.sampleRate;
  const rawSeconds = 10;
  const rawLen = sr * rawSeconds;
  const fade = Math.floor(sr * 1.5);
  const raw = new Float32Array(rawLen);

  // Deterministic PRNG + 2-stage low-pass brown/pink noise + soft 58Hz/116Hz cabin hum
  let seed = 0x574d_4341;
  let b0 = 0, b1 = 0, b2 = 0, lp1 = 0, lp2 = 0;
  for (let i = 0; i < rawLen; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 4294967296) * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    const pink = (b0 + b1 + b2 + white * 0.06) * 0.35;
    lp1 += (pink - lp1) * 0.038;
    lp2 += (lp1 - lp2) * 0.045;
    const t = i / sr;
    const hum = Math.sin(2 * Math.PI * 58 * t) * 0.018 + Math.sin(2 * Math.PI * 116 * t) * 0.008;
    raw[i] = Math.max(-0.9, Math.min(0.9, (lp2 * 1.45 + hum) * 0.45));
  }

  const outLen = rawLen - fade;
  const buf = ac.createBuffer(1, outLen, sr);
  const dst = buf.getChannelData(0);
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    dst[i] = raw[i]! * Math.sin(k * Math.PI * 0.5) + raw[outLen + i]! * Math.cos(k * Math.PI * 0.5);
  }
  for (let i = fade; i < outLen; i++) dst[i] = raw[i]!;
  proceduralLoop = buf;
  return buf;
}

async function loadDecodedCabin(ac: AudioContext): Promise<AudioBuffer | null> {
  if (decodedLoop) return decodedLoop;
  if (decodePromise) return decodePromise;
  decodePromise = (async () => {
    const primary = pick("cabin");
    const candidates = primary.endsWith(".m4a") ? ["/audio/cabin.m4a", "/audio/cabin.mp3"] : ["/audio/cabin.mp3", "/audio/cabin.m4a"];
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const decoded = await ac.decodeAudioData(arr);
        decodedLoop = makeSeamlessLoop(ac, decoded);
        return decodedLoop;
      } catch { /* try next format or keep procedural fallback */ }
    }
    return null;
  })();
  return decodePromise;
}

function mappedGain(vol: number): number {
  const clamped = Math.max(0, Math.min(1, vol));
  return clamped * 0.55;
}

function startBufferSource(ac: AudioContext, buf: AudioBuffer, fadeSeconds = 0.6) {
  if (!masterGain) return;
  const prevSrc = activeSource;
  const prevGain = activeGain;
  const now = ac.currentTime;

  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const g = ac.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(1, now + fadeSeconds);
  src.connect(g);
  g.connect(masterGain);
  src.start(now);

  activeSource = src;
  activeGain = g;

  if (prevSrc && prevGain) {
    prevGain.gain.cancelScheduledValues(now);
    prevGain.gain.setValueAtTime(prevGain.gain.value, now);
    prevGain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    window.setTimeout(() => {
      try { prevSrc.stop(); prevSrc.disconnect(); prevGain.disconnect(); } catch { /* already stopped */ }
    }, Math.ceil(fadeSeconds * 1000) + 60);
  }
}

function ensureElements() {
  if (typeof window === "undefined") return;
  if (!anchor) {
    const url = getSilentWavUrl();
    anchor = new Audio(url ?? pick("cabin"));
    anchor.loop = true;
    anchor.volume = url ? 0.05 : 0.001;
    anchor.preload = "auto";
    // Keep Web Audio synchronized if the OS pauses playback from Lock Screen / Control Center
    anchor.addEventListener("pause", () => {
      if (!suppressAnchorPause && wantPlaying) stopWebAudio(0.2);
    });
  }
  if (!chime) {
    chime = new Audio(pick("chime"));
    chime.volume = 0.65;
    chime.preload = "auto";
  }
}

function stopWebAudio(fadeSeconds = 0.25) {
  wantPlaying = false;
  playbackSeq++;
  const ac = ctx;
  const src = activeSource;
  const g = activeGain;
  activeSource = null;
  activeGain = null;
  if (!ac || !masterGain) return;
  const now = ac.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(masterGain.gain.value, now);
  masterGain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
  if (src) {
    window.setTimeout(() => {
      try { src.stop(); src.disconnect(); g?.disconnect(); } catch { /* ignore */ }
    }, Math.ceil(fadeSeconds * 1000) + 60);
  }
}

function playSynthChime(ac: AudioContext) {
  try {
    if (ac.state === "suspended") void ac.resume();
    const now = ac.currentTime;
    const notes = [659.25, 830.61]; // E5 -> G#5 warm cabin ding
    notes.forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      g.gain.setValueAtTime(0.0001, now + idx * 0.16);
      g.gain.linearRampToValueAtTime(0.18, now + idx * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.85);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.9);
    });
  } catch { /* unsupported */ }
}

export const cabin = {
  element(): HTMLAudioElement | null {
    ensureElements();
    return anchor;
  },
  setVolume(vol: number) {
    targetVolume = Math.max(0, Math.min(1, vol));
    if (ctx && masterGain && wantPlaying) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(mappedGain(targetVolume), now + 0.15);
    }
  },
  async start(vol?: number) {
    if (vol !== undefined) targetVolume = Math.max(0, Math.min(1, vol));
    ensureElements();
    wantPlaying = true;
    const seq = ++playbackSeq;

    // 1. Start silent Media Session anchor inside tap gesture
    if (anchor) {
      try { await anchor.play(); } catch { /* blocked: user can tap play on lock screen */ }
    }

    // 2. Start gapless Web Audio engine inside tap gesture
    const ac = getAudioContext();
    if (!ac || !masterGain) return;
    try {
      if (ac.state === "suspended") await ac.resume();
    } catch { /* ignore */ }
    if (!wantPlaying || seq !== playbackSeq) return;

    const now = ac.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(mappedGain(targetVolume), now + 0.55);

    if (decodedLoop) {
      if (!activeSource) startBufferSource(ac, decodedLoop, 0.45);
      return;
    }

    // Start procedural seamless buffer at t=0ms so there is zero startup delay,
    // then crossfade smoothly into the full decoded cabin recording once ready.
    if (!activeSource) startBufferSource(ac, getProceduralLoop(ac), 0.55);
    const decoded = await loadDecodedCabin(ac);
    if (decoded && wantPlaying && seq === playbackSeq) {
      startBufferSource(ac, decoded, 1.2);
    }
  },
  pause() {
    suppressAnchorPause = true;
    anchor?.pause();
    suppressAnchorPause = false;
    stopWebAudio(0.25);
  },
  stop() {
    suppressAnchorPause = true;
    if (anchor) { anchor.pause(); anchor.currentTime = 0; }
    suppressAnchorPause = false;
    stopWebAudio(0.3);
  },
  playing() {
    return wantPlaying && !!ctx && ctx.state === "running";
  },
  async ding() {
    ensureElements();
    try {
      if (chime) {
        chime.currentTime = 0;
        await chime.play();
        return;
      }
    } catch { /* fall through to synth chime */ }
    const ac = getAudioContext();
    if (ac) playSynthChime(ac);
  },
};
