"use client";
import { useMemo } from "react";
import type { PostcardJob } from "@/features/art/jobs";
import { ArtImage } from "./ArtImage";
import { localClock } from "@/features/travel/localTime";

/**
 * The view from a window seat, inside the progress ring: a round plane window with a swept wing
 * and winglet. The sky and sun/moon trajectory follow the destination's local time; puffy pixel
 * clouds with dawn/dusk rim lighting drift in three parallax layers (pure CSS, stepped once/sec
 * in calm mode to save battery) and stop when paused as the blind slides down.
 */
type Phase = "night" | "dawn" | "day" | "dusk";
const phaseOf = (h: number): Phase => (h < 5 || h >= 20 ? "night" : h < 7.5 ? "dawn" : h < 17 ? "day" : "dusk");

const SKY: Record<Phase, string> = {
  night: "linear-gradient(to bottom, #090e26, #16234a 58%, #263964)",
  dawn: "linear-gradient(to bottom, #354582, #7666a2 38%, #d6858f 68%, #f4b782)",
  day: "linear-gradient(to bottom, #2a68b2, #5390d0 45%, #97c3e6 75%, #cfe5f0)",
  dusk: "linear-gradient(to bottom, #262f66, #654b86 38%, #c06882 68%, #f09c6a)",
};

const HAZE: Record<Phase, string> = {
  night: "linear-gradient(to top, rgba(42,63,110,0.45), transparent)",
  dawn: "linear-gradient(to top, rgba(248,196,138,0.48), transparent)",
  day: "linear-gradient(to top, rgba(226,242,250,0.42), transparent)",
  dusk: "linear-gradient(to top, rgba(244,162,112,0.5), transparent)",
};

// [highlight, body, shade/rim]
const CLOUD: Record<Phase, [string, string, string]> = {
  night: ["#64759f", "#4b5a82", "#344166"],
  dawn: ["#fde8db", "#f2c3ba", "#d98f96"],
  day: ["#ffffff", "#f3f7fa", "#cbd8e6"],
  dusk: ["#fde0c4", "#e8a898", "#b97380"],
};

const hash = (x: number, y = 0) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Puffy lobe-shaped pixel clouds (drawn twice side by side for seamless CSS looping). */
function CloudStrip({ seed, top, body, shade, size }: { seed: number; top: string; body: string; shade: string; size: number }) {
  const clouds = useMemo(() => Array.from({ length: 5 }, (_, i) => {
    const w = 14 + Math.floor(hash(i, seed) * 14) * size;
    const x = Math.floor(i * 20 + hash(i, seed + 1) * 7);
    const y = Math.floor(hash(i, seed + 2) * 5);
    const domeOffset = 2 + Math.floor(hash(i, seed + 3) * 4);
    return { x, w, y, domeOffset };
  }), [seed, size]);

  const one = (dx: number) => clouds.map((c, i) => {
    const d1 = Math.max(6, Math.round(c.w * 0.55));
    const d2 = Math.max(4, Math.round(c.w * 0.36));
    return (
      <g key={`${dx}-${i}`}>
        {/* Main puffy body */}
        <rect x={dx + c.x} y={c.y + 4} width={c.w} height={3} fill={body} />
        <rect x={dx + c.x + 2} y={c.y + 2} width={Math.max(4, c.w - 4)} height={2} fill={body} />
        {/* Upper cumulus lobes */}
        <rect x={dx + c.x + c.domeOffset} y={c.y + 1} width={d1} height={2} fill={top} />
        <rect x={dx + c.x + c.domeOffset + 2} y={c.y} width={d2} height={1} fill={top} />
        {/* Top rim highlight */}
        <rect x={dx + c.x + 3} y={c.y + 2} width={Math.max(2, c.w - 7)} height={1} fill={top} />
        {/* Bottom shadow / dawn-dusk rim light */}
        <rect x={dx + c.x + 1} y={c.y + 7} width={Math.max(2, c.w - 2)} height={1} fill={shade} />
      </g>
    );
  });

  return (
    <svg viewBox="0 0 200 14" preserveAspectRatio="none" shapeRendering="crispEdges" className="h-full w-full" aria-hidden="true">
      {one(0)}{one(100)}
    </svg>
  );
}

/** Crisp 16×16 pixel sun or moon with stepped concentric pixel halo. */
function PixelCelestial({ phase, xPct, yPct }: { phase: Phase; xPct: number; yPct: number }) {
  if (phase === "night") {
    return (
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true"
        className="absolute h-[16%] w-[16%] -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${xPct}%`, top: `${yPct}%` }}>
        {/* Stepped pixel glow */}
        <rect x="3" y="1" width="10" height="14" fill="#f4ecd0" opacity="0.12" />
        <rect x="1" y="3" width="14" height="10" fill="#f4ecd0" opacity="0.12" />
        {/* Moon disk */}
        <rect x="5" y="3" width="6" height="10" fill="#f6efd4" />
        <rect x="4" y="4" width="8" height="8" fill="#f6efd4" />
        <rect x="3" y="5" width="10" height="6" fill="#f6efd4" />
        {/* Subtle crater shading */}
        <rect x="6" y="5" width="2" height="2" fill="#dfd5b4" />
        <rect x="9" y="8" width="2" height="2" fill="#dfd5b4" />
        <rect x="5" y="9" width="1" height="1" fill="#dfd5b4" />
      </svg>
    );
  }
  const core = phase === "day" ? "#fff7cf" : "#ffe0a3";
  const halo = phase === "day" ? "#fff2b2" : "#ffbe7b";
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true"
      className="absolute h-[18%] w-[18%] -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${xPct}%`, top: `${yPct}%` }}>
      <rect x="4" y="1" width="8" height="14" fill={halo} opacity="0.18" />
      <rect x="1" y="4" width="14" height="8" fill={halo} opacity="0.18" />
      <rect x="3" y="3" width="10" height="10" fill={halo} opacity="0.34" />
      <rect x="5" y="4" width="6" height="8" fill={core} />
      <rect x="4" y="5" width="8" height="6" fill={core} />
    </svg>
  );
}

const SKYLINE = (() => {
  const imgH = (240 / 224) * (164 / 240);
  const at = (y: number) => (y / 164) * imgH;
  const h = at(116) - at(64);
  return { h, top: (h - at(116)) / h };
})();

export function WindowView({ progress, paused, now, destination, skyZone, calm = false }: { progress: number; paused: boolean; now: number; destination: PostcardJob | null; skyZone?: string; calm?: boolean }) {
  const [hh, mm] = (skyZone ? localClock(now, skyZone) : localClock(now, Intl.DateTimeFormat().resolvedOptions().timeZone)).split(":").map(Number);
  const hour = hh! + mm! / 60;
  const phase = phaseOf(hour);
  const [cloudTop, cloudBody, cloudShade] = CLOUD[phase];
  const approach = destination ? Math.max(0, Math.min(1, (progress - 0.8) / 0.2)) : 0;
  const wingAngle = paused ? 0 : progress < 0.12 ? -1.8 : progress >= 0.8 ? 1.4 : 0;

  // Parabolic arc across the sky based on real local time
  const celestial = useMemo(() => {
    if (phase === "night") {
      const nHours = hour >= 20 ? hour - 20 : hour + 4; // 0..9 across night
      const t = Math.max(0.05, Math.min(0.95, nHours / 9));
      return { x: 18 + t * 64, y: 44 - Math.sin(t * Math.PI) * 26 };
    }
    const t = Math.max(0.04, Math.min(0.96, (hour - 5) / 15));
    return { x: 14 + t * 72, y: 54 - Math.sin(t * Math.PI) * 38 };
  }, [hour, phase]);

  const resumeAt = useMemo(() => now, [calm]); // eslint-disable-line react-hooks/exhaustive-deps
  const stars = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    x: hash(i, 1) * 94 + 3,
    y: hash(i, 2) * 56 + 4,
    s: hash(i, 3) < 0.18 ? 2 : 1,
    o: 0.45 + hash(i, 4) * 0.5,
  })), []);

  return (
    <div className={`window-view absolute inset-[9%] overflow-hidden rounded-full ${paused ? "is-paused" : ""}`} style={{ background: SKY[phase] }} aria-hidden="true">
      {phase === "night" && stars.map((s, i) => (
        <span key={i} className="absolute bg-[#e6ecff]" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, opacity: s.o }} />
      ))}

      <PixelCelestial phase={phase} xPct={celestial.x} yPct={celestial.y} />

      {/* Atmospheric horizon haze */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%]" style={{ background: HAZE[phase] }} />

      {/* Three parallax cloud layers */}
      {[
        { top: "20%", h: "10%", dur: 90, size: 1, o: 0.55, seed: 11 },
        { top: "38%", h: "13%", dur: 55, size: 1, o: 0.82, seed: 23 },
        { top: "60%", h: "19%", dur: 30, size: 2, o: 1, seed: 37 },
      ].map((l) => (
        <div key={l.seed} className={`${calm ? "" : "window-drift"} absolute left-0 w-[200%]`}
          style={calm
            ? { top: l.top, height: l.h, opacity: l.o, transform: `translate3d(${-(((now / 1000) % l.dur) / l.dur) * 50}%, 0, 0)` }
            : { top: l.top, height: l.h, opacity: l.o, animationDuration: `${l.dur}s`, animationDelay: `${-((resumeAt / 1000) % l.dur)}s` }}>
          <CloudStrip seed={l.seed} top={cloudTop} body={cloudBody} shade={cloudShade} size={l.size} />
        </div>
      ))}

      {/* Approach: destination skyline rises in the final fifth of the flight */}
      {destination && approach > 0 && (
        <div className="absolute inset-x-0 bottom-0 overflow-hidden transition-opacity duration-1000" style={{ opacity: approach, height: `${SKYLINE.h * 100}%` }}>
          <div className="absolute" style={{ width: `${(240 / 224) * 100}%`, left: `${-(8 / 224) * 100}%`, top: `${SKYLINE.top * 100}%` }}>
            <ArtImage job={destination} alt="" />
          </div>
        </div>
      )}

      {/* Swept aircraft wing with winglet, flap seam, engine pod, and nav strobe */}
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full transition-transform duration-1000" style={{ transform: `rotate(${wingAngle}deg)` }} shapeRendering="crispEdges" aria-hidden="true">
        {/* Engine nacelle shadow */}
        <polygon points="18,86 30,82 32,91 20,95" fill={phase === "night" ? "#262b3e" : "#7b8394"} />
        {/* Main wing body */}
        <polygon points="0,100 0,71 61,53 65,55 28,100" fill={phase === "night" ? "#383f58" : "#b5bcc9"} />
        {/* Wing upper leading-edge sheen */}
        <polygon points="0,71 61,53 61,56 0,75" fill={phase === "night" ? "#4e5676" : "#e8ecf2"} />
        {/* Flap track panel seam */}
        <line x1="2" y1="88" x2="48" y2="62" stroke={phase === "night" ? "#292e42" : "#8f97a8"} strokeWidth="1" />
        {/* Canted Winglet */}
        <polygon points="60,54 62,43 65,44 64,55" fill={phase === "night" ? "#444c6a" : "#9ba3b4"} />
        <polygon points="62,43 63,43 62,53 60,54" fill={phase === "night" ? "#5a6386" : "#d8dde8"} />
        {/* Blinking wingtip navigation strobe */}
        <rect x="61.5" y="41.5" width="2.5" height="2.5" className="wing-light" fill="#ff4a4a" />
      </svg>

      {/* Cabin window shade when paused + inner frame bevel */}
      <div className="window-blind">
        <span className="absolute bottom-1 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-black/20" />
      </div>
      <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_3px_10px_rgba(0,0,0,0.28),inset_0_0_0_2px_rgba(255,255,255,0.2)]" />
    </div>
  );
}
