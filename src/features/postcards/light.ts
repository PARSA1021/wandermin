/**
 * The light on a postcard is the light at the hour you landed there. The illustration is drawn once, then
 * its sky is repainted and everything else is graded for dawn, golden hour or night. Daytime keeps the
 * artist's own colours, and so do scenes already drawn in the light asked for (a sunset, a night skyline).
 */
import { bayer, PixelCanvas, rng, type Color } from "./pixel/canvas";
import type { Light } from "./styles";

type RGB = [number, number, number];
const rgb = (c: Color): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const hex = (v: RGB): Color => "#" + v.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("");
export const lum = (c: Color) => { const [r, g, b] = rgb(c); return 0.299 * r + 0.587 * g + 0.114 * b; };
export const mix = (a: Color, b: Color, t: number): Color => { const x = rgb(a), y = rgb(b); return hex([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as RGB); };

const SKY: Record<Exclude<Light, "day">, Color[]> = {
  dawn: ["#7f93c4", "#a9a9cf", "#d9b6cb", "#f2c9bd", "#fbe3c8"],
  golden: ["#4f5f9c", "#8a6fa3", "#d27f86", "#f0a56a", "#fbd38a"],
  night: ["#0e1430", "#141c40", "#1c2752", "#283566", "#3a477a"],
};
/** Multiply, then lift: [red, green, blue, lift towards colour, amount]. */
const GRADE: Record<Exclude<Light, "day">, { mul: RGB; to: Color; amount: number }> = {
  dawn: { mul: [1.0, 0.93, 0.96], to: "#c9a9c0", amount: 0.12 },
  golden: { mul: [1.05, 0.88, 0.72], to: "#e8894f", amount: 0.12 },
  night: { mul: [0.5, 0.54, 0.76], to: "#1a2450", amount: 0.1 },
};

export function relight(art: PixelCanvas, light: Light, seed: number): PixelCanvas {
  const sky = art.backdrop;
  if (light === "day" || !sky) return art;
  const { width: w, height: h } = art;
  const isSky = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && art.data[y * w + x] === sky.data[y * w + x];
  if (lum(sky.stops[0]!) < 62) return art; // already a night scene
  const [mr, , mb] = rgb(sky.stops[Math.floor(sky.stops.length / 2)]!);
  if (light === "golden" && mr > mb + 30) return art; // already a sunset

  const out = new PixelCanvas(w, h), { mul, to, amount } = GRADE[light], stops = SKY[light], n = stops.length - 1;
  const graded = new Map<Color, Color>();
  const grade = (c: Color) => {
    let g = graded.get(c);
    if (!g) {
      const v = rgb(c);
      g = mix(hex([v[0] * mul[0], v[1] * mul[1], v[2] * mul[2]]), to, amount);
      // strong warm colours — a red tower, gold leaf, an iron bridge — read as floodlit after dark
      const warm = Math.max(0, Math.min(1, (v[0] - v[2] - 30) / 110));
      if (light === "night") g = mix(g, mix(c, "#ffb35c", 0.12), warm * 0.55);
      graded.set(c, g);
    }
    return g;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (isSky(x, y)) {
      const t = Math.min(1, y / Math.max(1, sky.y1)) * n, i = Math.min(n - 1, Math.floor(t));
      out.set(x, y, bayer(x, y) < t - i ? stops[i + 1]! : stops[i]!);
    } else { const c = art.get(x, y); if (c) out.set(x, y, grade(c)); }
  }
  if (light === "night") {
    const r = rng(seed);
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(r() * w), y = Math.floor(r() * sky.y1 * 0.7), bright = r() < 0.25;
      if (isSky(x, y)) out.set(x, y, bright ? "#fff6d8" : "#8e9bcb");
    }
    if (!sunToMoon(art, out)) moon(out, isSky, w, r);
    lightWindows(art, out, isSky, r);
  }
  return out;
}

/** A crescent in the emptiest of a few spots, clear of the stamp in the right-hand corner. */
function moon(out: PixelCanvas, isSky: (x: number, y: number) => boolean, w: number, r: () => number) {
  const spots = [24, 48, 72, 98, 124].map((x) => ({ x, y: 13 + Math.floor(r() * 6) }))
    .map((s) => { let free = 0; for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) if (isSky(s.x + dx, s.y + dy)) free++; return { ...s, free }; });
  const best = spots.reduce((a, b) => (b.free > a.free ? b : a));
  if (best.free < 300 || best.x > w) return;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++)
    if (dx * dx + dy * dy <= 33 && (dx - 3) ** 2 + (dy + 2) ** 2 > 27) out.set(best.x + dx, best.y + dy, "#fdf0c4");
}

interface Patch { ci: number; cells: number[]; minX: number; maxX: number; minY: number; maxY: number; skyEdge: number; edge: number; around: Map<number, number> }

/** Same-colour patches of the drawing, with what surrounds each of them. */
function* patches(art: PixelCanvas, isSky: (x: number, y: number) => boolean): Generator<Patch> {
  const { width: w, height: h, data } = art, seen = new Uint8Array(w * h);
  for (let start = 0; start < data.length; start++) {
    if (seen[start] || isSky(start % w, Math.floor(start / w))) continue;
    const ci = data[start]!, p: Patch = { ci, cells: [start], minX: w, maxX: 0, minY: h, maxY: 0, skyEdge: 0, edge: 0, around: new Map() };
    seen[start] = 1;
    for (let i = 0; i < p.cells.length; i++) {
      const at = p.cells[i]!, x = at % w, y = (at - x) / w;
      p.minX = Math.min(p.minX, x); p.maxX = Math.max(p.maxX, x); p.minY = Math.min(p.minY, y); p.maxY = Math.max(p.maxY, y);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { p.edge++; continue; }
        const q = ny * w + nx;
        if (isSky(nx, ny)) { p.edge++; p.skyEdge++; }
        else if (data[q] === ci) { if (!seen[q]) { seen[q] = 1; p.cells.push(q); } }
        else { p.edge++; p.around.set(data[q]!, (p.around.get(data[q]!) ?? 0) + 1); }
      }
    }
    if (ci >= 0) yield p;
  }
}

/** What was the sun by day is a full moon at night, wherever nothing stands in front of it. */
function sunToMoon(art: PixelCanvas, out: PixelCanvas): boolean {
  let found = false;
  for (const s of art.suns) {
    if (lum(s.color) < 185 || rgb(s.color)[0] < rgb(s.color)[2] + 24) continue; // white discs are domes and clouds
    for (let y = Math.floor(s.cy - s.r); y <= s.cy + s.r + 1; y++) for (let x = Math.floor(s.cx - s.r); x <= s.cx + s.r + 1; x++)
      if ((x - s.cx) ** 2 + (y - s.cy) ** 2 <= s.r * s.r + s.r && art.get(x, y) === s.color) out.set(x, y, "#fbf0cc");
    found = true;
  }
  return found;
}

/** Small upright patches set in a plain wall are windows; after dark about half of them are lit. */
function lightWindows(art: PixelCanvas, out: PixelCanvas, isSky: (x: number, y: number) => boolean, r: () => number) {
  const { width: w, height: h } = art, palette = art.colors();
  for (const p of patches(art, isSky)) {
    const bw = p.maxX - p.minX + 1, bh = p.maxY - p.minY + 1, n = p.cells.length;
    if (n > 14 || bw > 3 || bh > 5 || bw > bh + 1 || n < bw * bh || p.skyEdge || p.maxY > h * 0.86) continue;
    const [wall, share] = [...p.around].reduce((a, b) => (b[1] > a[1] ? b : a), [-1, 0]);
    if (wall < 0 || share / p.edge < 0.6) continue;
    const [wr, wg, wb] = rgb(palette[wall]!), diff = lum(palette[wall]!) - lum(palette[p.ci]!);
    if (wg > wr + 6 && wg > wb + 6) continue; // leaves, not a wall
    // one lone pixel is only a window when it is lighter than a greyish wall
    if (n === 1 ? diff > -18 || Math.max(wr, wg, wb) - Math.min(wr, wg, wb) > 60 : Math.abs(diff) < 24) continue;
    if (r() < 0.5) { const glow = r() < 0.7 ? "#ffd676" : "#f3b04f"; for (const c of p.cells) out.set(c % w, Math.floor(c / w), glow); }
  }
}
