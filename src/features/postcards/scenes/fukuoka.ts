import { bayer, rng, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, lanternString, people, sky, water, windows } from "./common";

/** Fukuoka: yatai food stalls under red lanterns on the Naka river, neon reflections and Fukuoka Tower. */
const P = {
  sky: ["#131a3c", "#1f2a5a", "#3a3f78", "#6a5088"], building: ["#232a52", "#2c3462", "#353c6c", "#282c50"], lit: "#ffdf8a", dark: "#1b2144",
  glass: "#5f8fc8", glassLight: "#a8d0f0", glassDark: "#33558c", water: "#1c2450", waterLight: "#3f4a86", waterDark: "#141a3c", neon: ["#ff5a7a", "#5ad0e0", "#ffcf5a", "#b07aff", "#6ae08a"],
  wood: "#8a5434", woodDark: "#5a3626", noren: "#c8322f", norenAlt: "#2f4f94", cream: "#fff0c8", glow: "#ffc860", quay: "#4a4660", quayLight: "#66607c",
};
function yatai(c: PixelCanvas, x: number, w: number, noren: string, seed: number) {
  const top = 72, base = 100;
  c.rect(x + 1, top + 6, w - 2, 14, P.glow); c.paint((a, b) => (bayer(a, b) < 0.3 ? P.cream : null), x + 1, top + 6, x + w - 2, top + 14);
  for (let k = 0; k < 5; k++) c.hline(x - 1 - (k > 2 ? 1 : 0), x + w + (k > 2 ? 1 : 0), top + k, k === 0 ? "#f3ead8" : noren);
  for (let i = x; i < x + w; i++) { if (i % 5) { c.rect(i, top + 5, 1, 4, noren); if (i % 5 === 3) c.rect(i, top + 6, 1, 2, P.cream); } }
  // cook, pots and steam
  const m = x + Math.floor(w / 2); c.set(m, top + 11, "#e3b48f"); c.set(m, top + 10, "#fdf9ef"); c.hline(m - 1, m + 1, top + 12, "#fdf9ef"); c.hline(m - 1, m + 1, top + 13, "#fdf9ef"); c.rect(m + 4, top + 12, 4, 3, "#66607c"); for (let k = 0; k < 6; k++) c.set(m + 5 + (k % 2), top + 11 - k, "#fff6e0"); for (let i = 2; i < 9; i += 3) c.rect(x + i, top + 11, 1, 4, ["#4f9a6a", "#c8632f", "#f3ead8"][i % 3]!);
  c.rect(x, top + 15, w, 3, P.wood); c.rect(x, top + 18, w, base - top - 19, P.woodDark); for (let i = x + 2; i < x + w; i += 4) c.rect(i, top + 18, 1, base - top - 19, P.wood);
  // customers on stools
  const r = rng(seed); for (let i = x + 5; i < x + w - 3; i += 8) { const col = ["#3f6ab0", "#d8d2c4", "#b0483f", "#4f8a6a", "#e2b84a"][Math.floor(r() * 5)]!; c.rect(i, top + 15, 3, 2, "#2b2430"); c.rect(i, top + 17, 3, 1, "#e3b48f"); c.rect(i - 1, top + 18, 5, 5, col); c.hline(i - 1, i + 3, top + 23, "#2b2f45"); c.rect(i + 1, top + 24, 1, 4, "#a59ab0"); }
  for (const lx of [x - 2, x + w]) { c.rect(lx, top + 6, 3, 5, "#e8402f"); c.set(lx + 1, top + 8, P.cream); c.hline(lx, lx + 2, top + 5, "#2b2430"); c.hline(lx, lx + 2, top + 11, "#2b2430"); }
}
export const fukuokaScene: PostcardScene = {
  cityId: "fukuoka", accent: "#c8322f", postmarkInk: "#f4dfc0", windowFocus: [120, 82],
  description: "Pixel-art view of Fukuoka at night: glowing yatai food stalls with red lanterns and customers on stools beside the Naka river, colourful neon reflections, city lights and the mirrored Fukuoka Tower.",
  draw(c) {
    sky(c, P.sky, 60); const r = rng(81); for (let i = 0; i < 26; i++) c.set(Math.floor(r() * W), Math.floor(r() * 30), "#cfd4f0"); c.disc(142, 14, 5, "#fff0c8"); c.disc(144, 13, 4, P.sky[1]!);
    for (let x = -2, i = 0; x < W; i++) { const w = 12 + Math.floor(r() * 12), h = 14 + Math.floor(r() * 24); c.rect(x, 58 - h, w, h, P.building[i % 4]!); windows(c, i + 5, x + 2, 60 - h, w - 3, h - 4, P.lit, P.dark, 0.4, 3, 3); if (r() < 0.6) { const n = P.neon[i % 5]!; c.rect(x + 2, 58 - h - 4, w - 5, 4, n); c.hline(x + 3, x + w - 5, 58 - h - 2, "#fdf9ef"); } x += w; }
    // tower: slim triangular prism of half-mirrors
    for (let y = 8; y < 58; y++) { const hw = 3 + (y - 8) * 0.075; for (let x = Math.round(30 - hw); x <= Math.round(30 + hw); x++) c.set(x, y, x < 30 ? ((x + y) % 5 === 0 ? P.glassLight : P.glass) : (x + y) % 6 === 0 ? P.glass : P.glassDark); } c.rect(30, 1, 1, 8, "#e8e4f0"); c.set(30, 0, "#ff5a5a"); c.rect(26, 40, 9, 3, P.lit); for (let y = 12; y < 38; y += 4) c.set(30, y, "#ffd0e0");
    water(c, 58, P.water, P.waterLight, P.waterDark, 82); for (let x = 2; x < W; x += 9) { const n = P.neon[Math.floor(r() * 5)]!; for (let y = 60; y < 74; y++) if ((y & 1) && bayer(x, y) < 0.8 - (y - 60) / 22) c.hline(x + Math.round(Math.sin(y)), x + 3 + Math.round(Math.sin(y)), y, n); }
    c.rect(0, 74, W, H - 74, P.quay); c.hline(0, W, 74, P.quayLight); for (let x = 0; x < W; x += 4) c.rect(x, 69, 1, 5, P.quayLight); c.hline(0, W, 69, P.quayLight); c.paint((x, y) => (bayer(x, y) < 0.3 - Math.abs(y - 101) * 0.02 ? "#8a6a5a" : null), 0, 99);
    lanternString(c, 0, 112, 60, 4, ["#e8402f", "#f3ead8"]); lanternString(c, 112, W - 1, 60, 4, ["#e8402f", "#f3ead8"]);
    yatai(c, 14, 54, P.noren, 1); yatai(c, 84, 56, P.norenAlt, 2); yatai(c, 156, 54, P.noren, 3); people(c, 84, 105, 4, 220, 12, ["#3f6ab0", "#d8d2c4", "#b0483f", "#e2b84a", "#6a5088"]);
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#1f2a5a"); c.rect(x + 6, y + 3, 8, 11, "#e8402f"); c.rect(x + 5, y + 5, 10, 7, "#e8402f"); c.hline(x + 7, x + 12, y + 2, "#2b2430"); c.hline(x + 7, x + 12, y + 14, "#2b2430"); c.rect(x + 9, y + 5, 2, 7, P.cream); for (const k of [6, 8, 10]) c.hline(x + 5, x + 14, y + k, "#b82a24"); c.rect(x + 9, y + 15, 2, 2, P.glow);
  },
};
