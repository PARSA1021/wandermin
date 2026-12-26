"use client";
/**
 * Client for the art worker. Finished images are small native-size PNGs (240×164 etc.), scaled up
 * crisply with CSS; they are kept in memory and in Cache Storage, so a postcard is drawn once per device.
 */
import { artKey, type ArtJob, type ArtResult } from "@/features/art/jobs";

const CACHE = "wm-art-v4"; // v4: arrival light, card styles, new stamp and postmark
if (typeof caches !== "undefined") { for (const old of ["wm-art-v1", "wm-art-v2", "wm-art-v3"]) void caches.delete(old).catch(() => {}); }
const memory = new Map<string, Promise<string>>();
let worker: Worker | null | undefined;
let seq = 0;
type Reply = { blob: Blob } | { pixels: ArtResult } | null;
const waiting = new Map<number, (r: Reply) => void>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("../features/art/art.worker.ts", import.meta.url));
    worker.onmessage = (e: MessageEvent<{ id: number; error?: string; blob?: Blob } & Partial<ArtResult>>) => {
      const { id, error, blob, width, height, pixels } = e.data;
      waiting.get(id)?.(error ? null : blob ? { blob } : pixels ? { pixels: { width: width!, height: height!, pixels } } : null);
      waiting.delete(id);
    };
  } catch {
    worker = null;
  }
  return worker;
}

function toPngBlob(r: ArtResult): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = r.width; c.height = r.height;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(r.pixels), r.width, r.height), 0, 0);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}

/** A finished PNG for the job: encoded in the worker where possible, otherwise here. */
async function render(job: ArtJob): Promise<Blob | null> {
  const w = getWorker();
  if (w) {
    const reply = await new Promise<Reply>((resolve) => { const id = ++seq; waiting.set(id, resolve); w.postMessage({ id, job }); });
    if (!reply) return null;
    return "blob" in reply ? reply.blob : toPngBlob(reply.pixels);
  }
  // no worker support: render here, still lazily loaded
  const [{ renderArt }, { fadePixels }] = await Promise.all([import("@/features/art/render"), import("@/features/art/fade")]);
  const ghost = job.kind === "postcard" && !!job.ghost;
  const out = renderArt(ghost ? { ...job, ghost: undefined } : job);
  if (!out) return null;
  if (ghost) fadePixels(out.pixels);
  return toPngBlob(out);
}

const cacheUrl = (key: string) => `/__art/${encodeURIComponent(key)}.png`;

export function artUrl(job: ArtJob): Promise<string> {
  const key = artKey(job);
  const hit = memory.get(key);
  if (hit) return hit;
  const p = (async () => {
    try {
      const cache = await caches.open(CACHE);
      const stored = await cache.match(cacheUrl(key));
      if (stored) return URL.createObjectURL(await stored.blob());
    } catch { /* no Cache Storage (private mode): just render */ }
    const blob = await render(job);
    if (!blob) throw new Error("no art");
    if (job.kind === "postcard") {
      try { await (await caches.open(CACHE)).put(cacheUrl(key), new Response(blob, { headers: { "Content-Type": "image/png" } })); } catch { /* best effort */ }
    }
    return URL.createObjectURL(blob);
  })();
  memory.set(key, p);
  p.catch(() => memory.delete(key));
  if (memory.size > 150) {
    const oldestKey = memory.keys().next().value;
    if (oldestKey) {
      const oldestPromise = memory.get(oldestKey);
      memory.delete(oldestKey);
      oldestPromise?.then((u) => { if (u.startsWith("blob:")) URL.revokeObjectURL(u); }).catch(() => {});
    }
  }
  return p;
}

const loadArt = async (job: ArtJob) => { const img = new Image(); img.src = await artUrl(job); await img.decode(); return img; };

/**
 * A large, crisp PNG (pixel art scaled up without smoothing). Two jobs make one picture: the boarding pass
 * above its postcard, each at a whole-number scale so both end up exactly as wide.
 */
export async function artPngFile(jobs: readonly ArtJob[], filename: string): Promise<File> {
  const imgs = await Promise.all(jobs.map(loadArt));
  const single = imgs.length === 1, width = 1680, gap = 60;
  const sized = imgs.map((img) => { const k = Math.round(width / img.naturalWidth); return { img, w: img.naturalWidth * k, h: img.naturalHeight * k }; });
  const c = document.createElement("canvas");
  c.width = single ? sized[0]!.w : width + gap * 2;
  c.height = sized.reduce((h, s) => h + s.h, 0) + (single ? 0 : gap * (sized.length + 1));
  const ctx = c.getContext("2d")!;
  if (!single) { ctx.fillStyle = "#d9c9a4"; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.imageSmoothingEnabled = false;
  let y = single ? 0 : gap;
  for (const s of sized) { ctx.drawImage(s.img, (c.width - s.w) / 2, y, s.w, s.h); y += s.h + gap; }
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
  return new File([blob], `${filename}.png`, { type: "image/png" });
}

/** Save to the device. */
export function saveFile(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export const canShareImages = () => {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try { return !!nav.share && !!nav.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] }); } catch { return false; }
};

/** Open the phone's share sheet with the picture. */
export async function shareFile(file: File, text: string): Promise<"shared" | "cancelled"> {
  try { await navigator.share({ files: [file], title: "AIRMIND", text }); return "shared"; }
  catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; throw e; }
}
