import { bayer, rng, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, birds, cloud, dome, leaf, ridge, sailboat, sky, treeRow } from "./common";

/** Dubrovnik: terracotta roofs inside white sea walls, Mount Srđ behind and the clear Adriatic below. */
const P = {
  sky: ["#4f9ad0", "#7fbadd", "#b6d8e4", "#eeeada"], cloud: "#fdfaf0", cloudShade: "#d2e0e2", hill: "#8f9a78", hillDark: "#6f7d60", rock: "#b9b29a",
  wall: "#e6dcc2", wallShade: "#c0b496", wallDark: "#9a8e72", roof: "#d9683a", roofLight: "#ee8a50", roofDark: "#a8482c", facade: "#f1e6cc", window: "#6a5a4a",
  sea: "#1f7fa8", seaMid: "#2f9dbc", seaLight: "#7fd0d2", foam: "#eefaf4",
};
function house(c: PixelCanvas, x: number, y: number, w: number, h: number) {
  c.rect(x, y, w, h, P.facade); c.rect(x + w - 2, y, 2, h, P.wallShade);
  for (let k = 0; k < 4; k++) c.hline(x - 1 + k, x + w - k, y - 1 - k, k === 3 ? P.roofLight : (k + x) % 2 ? P.roof : P.roofDark);
  for (let i = x + 2; i < x + w - 2; i += 3) c.rect(i, y + 2, 1, 2, P.window);
}
export const dubrovnikScene: PostcardScene = {
  cityId: "dubrovnik", accent: "#c2502c", windowFocus: [104, 60],
  description: "Pixel-art view of Dubrovnik in bright midday sun: terracotta roofs packed inside white sea walls and round forts, a cathedral dome and bell tower, a dry green mountain behind and sailing boats on the turquoise Adriatic.",
  draw(c) {
    sky(c, P.sky, 60); cloud(c, 14, 60, 14, P.cloud, P.cloudShade, 3); cloud(c, 118, 156, 20, P.cloud, P.cloudShade);
    ridge(c, (x) => 34 + Math.abs(x - 70) * 0.14 + Math.sin(x / 9) * 1.6, P.hill, P.hillDark); c.paint((x, y) => { const g = c.get(x, y); return g === P.hill && leaf(x, y) < 0.22 ? P.hillDark : g === P.hill && leaf(x + 40, y) < 0.08 ? P.rock : null; });
    c.rect(68, 27, 1, 8, P.wallDark); c.hline(66, 70, 29, P.wallDark);
    // sea
    c.gradient(78, H, [P.seaLight, P.seaMid, P.sea, P.sea]); const r = rng(9); for (let i = 0; i < 46; i++) { const x = Math.floor(r() * W), y = 82 + Math.floor(r() * 25); c.hline(x, x + 2 + Math.floor(r() * 5), y, bayer(x, y) < 0.5 ? P.seaLight : P.foam); }
    // the town, stepping up from the walls
    for (const [row, y0] of [[0, 50], [1, 56], [2, 62], [3, 68]] as const) for (let x = 24 + row * 3; x < 184 - row * 2; ) { const w = 9 + Math.floor(r() * 6); house(c, x, y0 + Math.floor(r() * 3), w, 16); x += w + 1; }
    // cathedral dome, bell tower
    c.rect(98, 42, 16, 14, P.facade); c.rect(111, 42, 3, 14, P.wallShade); dome(c, 106, 41, 7, 8, "#8fa3a0", "#b9c8c2", "#6a7f7d"); c.rect(106, 30, 1, 3, P.wallDark);
    c.rect(146, 32, 7, 28, P.facade); c.rect(151, 32, 2, 28, P.wallShade); c.rect(148, 36, 2, 5, P.window); dome(c, 149, 31, 3, 4, "#8fa3a0", "#b9c8c2", "#6a7f7d");
    // walls with forts
    c.rect(16, 71, 176, 11, P.wall); c.paint((x, y) => (bayer(x, y) < 0.18 ? P.wallShade : null), 16, 73, 191, 81); for (let x = 16; x < 192; x += 4) c.rect(x, 69, 2, 2, P.wall); c.hline(16, 191, 82, P.wallDark);
    for (const [x, w, t] of [[8, 20, 54], [178, 24, 60], [92, 14, 66]] as const) { c.rect(x, t, w, 84 - t, P.wall); c.rect(x + w - 5, t, 5, 84 - t, P.wallShade); for (let i = x - 1; i < x + w; i += 4) c.rect(i, t - 3, 2, 3, P.wall); c.hline(x - 1, x + w, t, P.wallDark); c.rect(x + 5, t + 7, 2, 3, P.window); c.rect(x + 11, t + 7, 2, 3, P.window); }
    // rocks and foam at the foot
    c.paint((x, y) => { const t = 83 + leaf(x, 3) * 4; return x > 2 && x < 206 && y < t ? (leaf(x, y) < 0.5 ? P.rock : P.wallDark) : null; }, 0, 83, W - 1, 88); for (let x = 2; x < 206; x += 2) c.set(x, 87 + (x % 3), P.foam);
    treeRow(c, 3, 66, "#4f7a4a", "#6f9a5a", "#365a3a", 204, W + 6, 1); treeRow(c, 8, 70, "#4f7a4a", "#6f9a5a", "#365a3a", -4, 8, 1);
    sailboat(c, 34, 98, 24, 28, "#fdfaf0", "#c2502c", "#fdfaf0"); sailboat(c, 146, 95, 16, 18, "#fdfaf0", "#2f5f94", "#fdfaf0"); for (const x of [82, 96, 112]) { c.hline(x, x + 8, 101 + (x % 3), "#e2b84a"); c.set(x + 4, 99 + (x % 3), "#c8432f"); c.set(x + 4, 100 + (x % 3), "#c8432f"); }
    birds(c, 6, 70, 8, 160, 28, 5, "#fdfaf0");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#9fd0de"); for (const [dx, dy] of [[1, 6], [8, 5], [13, 7]] as const) { c.rect(x + dx, y + dy + 3, 6, 6, P.facade); for (let k = 0; k < 3; k++) c.hline(x + dx + k, x + dx + 5 - k, y + dy + 2 - k, P.roof); }
    c.rect(x, y + 11, w, 4, P.wall); for (let i = x; i < x + w; i += 3) c.set(i, y + 10, P.wall); c.rect(x, y + 15, w, h - 15, P.seaMid); c.hline(x + 3, x + 9, y + 16, P.foam);
  },
};
