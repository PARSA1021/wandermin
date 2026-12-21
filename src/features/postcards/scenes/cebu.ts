import { bayer, rng, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, birds, cloud, leaf, palm, people, ridge, sky } from "./common";

/** Cebu: outrigger bangkas on a glass-clear lagoon, white sand, fish below and Magellan's Cross pavilion. */
const P = {
  sky: ["#2f8fd8", "#64b4e8", "#a8dcec", "#e8f4e4"], cloud: "#ffffff", cloudShade: "#c8e4ee", hill: "#5f9a7a", hillDark: "#437a62", deep: "#1a7fb8", mid: "#2fb0c8", light: "#7fe4d8", pale: "#c4f4e4",
  foam: "#ffffff", sand: "#fbf0d0", sandDark: "#e2d0a4", reef: "#2a8a98", wood: "#8a5a3a", stone: "#e2d4b4", stoneDark: "#b8a684", roof: "#a8503a", roofDark: "#7f382c",
};
function bangka(c: PixelCanvas, x: number, y: number, len: number, hull: string, trim: string) {
  c.paint((a, b) => (bayer(a, b) < 0.45 ? P.reef : null), x + 3, y + 8, x + len - 3, y + 10);
  c.hline(x - 4, x + len + 4, y + 7, "#e2b86a"); c.hline(x - 3, x + len + 3, y - 4, "#c89a50");
  for (const k of [0.22, 0.5, 0.78]) c.line(x + Math.round(len * k) - 3, y - 4, x + Math.round(len * k) + 3, y + 7, "#c89a50");
  c.polygon([[x - 5, y - 3], [x + 2, y], [x + len - 2, y], [x + len + 6, y - 4], [x + len - 3, y + 5], [x + 3, y + 5]], hull); c.hline(x, x + len, y, trim); c.hline(x + 3, x + len - 3, y + 3, trim);
  c.rect(x + 8, y - 8, len - 18, 2, "#fdfdf6"); c.hline(x + 7, x + len - 10, y - 9, trim); for (let i = x + 9; i < x + len - 10; i += 6) c.rect(i, y - 6, 1, 6, P.wood); people(c, x + len, y, x + 11, x + len - 14, 3, ["#f0c24a", "#e8503a", "#fdfdf6"]);
}
export const cebuScene: PostcardScene = {
  cityId: "cebu", accent: "#1a7fa8", windowFocus: [96, 74],
  description: "Pixel-art view of Cebu under a tropical sky: painted outrigger bangka boats floating on clear turquoise water with fish and coral below, a white beach with leaning palms and the tiled pavilion of Magellan's Cross.",
  draw(c) {
    sky(c, P.sky, 50); cloud(c, 18, 66, 26, P.cloud, P.cloudShade, 4); cloud(c, 34, 56, 21, P.cloud, P.cloudShade, 3); cloud(c, 98, 150, 16, P.cloud, P.cloudShade, 3); cloud(c, 120, 146, 32, P.cloud, P.cloudShade);
    ridge(c, (x) => 49 - Math.max(0, 13 - Math.abs(x - 48) * 0.28) - Math.max(0, 8 - Math.abs(x - 112) * 0.24) + Math.sin(x / 6), P.hill, P.hillDark, P.hillDark, 0.2);
    c.gradient(50, 100, [P.deep, P.mid, P.light, P.pale]); c.rect(0, 100, W, H - 100, P.pale); const r = rng(61); for (let i = 0; i < 54; i++) { const x = Math.floor(r() * W), y = 52 + Math.floor(r() * 46); c.hline(x, x + 2 + Math.floor(r() * 6), y, y < 66 ? P.light : P.foam); }
    // coral and fish in the shallows
    for (const [x, y, rad] of [[18, 98, 7], [58, 102, 5], [96, 100, 6], [128, 104, 5]] as const) c.paint((a, b) => ((a - x) ** 2 + ((b - y) * 2) ** 2 < rad * rad * 2 && leaf(a, b) < 0.55 ? (leaf(b, a) < 0.3 ? "#e88a8a" : P.reef) : null), x - 14, y - 8, x + 14, H - 1);
    for (let i = 0; i < 11; i++) { const x = 8 + Math.floor(r() * 128), y = 88 + Math.floor(r() * 16), col = ["#f0a03a", "#f0d04a", "#3f5fb0"][i % 3]!; c.hline(x, x + 3, y, col); c.set(x + 1, y - 1, col); c.set(x - 1, y - 1, col); c.set(x - 1, y + 1, col); }
    bangka(c, 84, 66, 44, "#e8503a", "#fdfdf6"); bangka(c, 14, 78, 58, "#2f6fc0", "#f0c24a");
    // beach on the right with the pavilion
    const shore = (y: number) => 150 + Math.sin(y / 7) * 3 - (y - 58) * 0.5; c.paint((x, y) => { const s = shore(y); return x > s + 3 ? (bayer(x, y) < 0.1 ? P.sandDark : P.sand) : x > s ? P.foam : null; }, 100, 58); c.paint((x, y) => (y > 46 + leaf(x, 1) * 5 && y < 64 ? (leaf(x, y) < 0.4 ? "#2f7a4a" : "#4f9a58") : null), 152, 44, W - 1, 64);
    const cx = 184; c.rect(cx - 15, 62, 31, 24, P.stone); c.rect(cx + 9, 62, 7, 24, P.stoneDark); for (const x of [cx - 12, cx - 3, cx + 6]) { c.rect(x, 69, 6, 17, "#6a5648"); c.hline(x + 1, x + 4, 68, "#6a5648"); } c.rect(cx, 69, 1, 15, "#4a2c20"); c.hline(cx - 2, cx + 2, 73, "#4a2c20"); c.hline(cx - 16, cx + 16, 61, P.stoneDark); for (let k = 0; k < 13; k++) c.hline(cx - 17 + Math.round(k * 1.25), cx + 17 - Math.round(k * 1.25), 60 - k, k % 3 === 0 ? P.roofDark : P.roof); c.rect(cx, 42, 1, 6, P.roofDark); c.hline(cx - 1, cx + 1, 44, P.roofDark);
    for (const [x, b, h, l] of [[158, 92, 46, -1.1], [214, 98, 50, -0.7], [168, 104, 30, -0.8]] as const) palm(c, x, b, h, l, ["#3f9a4a", "#6ab858", "#2f7a40"], "#9a7450", "#74543a", 13); people(c, 62, 102, 150, 220, 8, ["#e8503a", "#2f6fc0", "#f0c24a", "#fdfdf6"]); birds(c, 63, 70, 8, 150, 26, 4, "#ffffff");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, P.light); c.rect(x, y, w, 7, "#a8dcec"); c.disc(x + 15, y + 4, 2, "#fff0b0"); c.polygon([[x + 2, y + 8], [x + 18, y + 8], [x + 15, y + 12], [x + 5, y + 12]], "#e8503a"); c.hline(x + 1, x + 18, y + 14, "#c89a50"); c.line(x + 6, y + 9, x + 5, y + 14, "#c89a50"); c.line(x + 13, y + 9, x + 14, y + 14, "#c89a50"); c.hline(x + 5, x + 13, y + 4, "#fdfdf6"); c.rect(x + 6, y + 5, 1, 3, P.wood); c.rect(x + 12, y + 5, 1, 3, P.wood);
  },
};
