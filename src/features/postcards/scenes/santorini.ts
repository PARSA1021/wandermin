import { bayer, rng, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, birds, cloud, dome, foliage, leaf, ridge, sailboat, sky } from "./common";

/** Santorini: Oia's white terraces and blue domes over the caldera as the sun goes down. */
const P = {
  sky: ["#5f7fc0", "#a08cc0", "#e79a9a", "#f9b878", "#ffdf98"], cloud: "#ffd9b0", cloudShade: "#d99aa0", sun: "#fff3c4", island: "#7a5a80", islandLight: "#9a7492",
  sea: "#3f6aa4", seaDark: "#2f5288", seaGlow: "#ffd08a", white: "#fdf6ea", shade: "#d3cfdc", shadeDark: "#a9a6c2", blue: "#2f6fc0", blueLight: "#5f9ae0", blueDark: "#1f4a90",
  rock: "#8a5a4a", rockDark: "#643f3a", rockLight: "#ab7560", pink: "#e0508a", pinkLight: "#f58ab4", pinkDark: "#a83068", leaf: "#4f7a4a", ochre: "#efc98a",
};
/** Height of the ground at x: a cliff that climbs to the right. */
const ground = (x: number) => (x < 40 ? 200 : 96 - ((x - 40) / 184) ** 0.72 * 52);
function cube(c: PixelCanvas, x: number, y: number, w: number, h: number, wall = P.white) {
  c.rect(x, y, w, h, wall); c.rect(x + w - 3, y, 3, h, P.shade); c.hline(x, x + w - 1, y + h - 1, P.shadeDark); c.hline(x, x + w - 1, y, "#ffffff");
}
export const santoriniScene: PostcardScene = {
  cityId: "santorini", accent: "#2f6fc0", windowFocus: [120, 58],
  description: "Pixel-art view of Oia, Santorini at sunset: white cubic houses and blue-domed churches stepping up the cliff, pink bougainvillea, a bell arch, and the sun setting into the caldera with sailing boats.",
  draw(c) {
    sky(c, P.sky, 66); c.disc(36, 54, 9, "#ffe9b0"); c.disc(36, 54, 7, P.sun); cloud(c, 52, 104, 36, P.cloud, P.cloudShade, 3); cloud(c, 4, 30, 26, P.cloud, P.cloudShade); cloud(c, 116, 158, 18, P.cloud, P.cloudShade);
    ridge(c, (x) => (x < 104 ? 66 - Math.max(0, 9 - Math.abs(x - 84) * 0.3) - Math.max(0, 5 - Math.abs(x - 6) * 0.25) : 200), P.island, P.islandLight);
    c.rect(0, 67, W, H - 67, P.sea); c.paint((x, y) => (Math.abs(x - 36) < 5 + (y - 67) * 0.35 && (y & 1) && bayer(x, y) < 0.7 ? P.seaGlow : bayer(x, y) < 0.12 ? P.seaDark : null), 0, 67);
    c.paint((x, y) => (y > ground(x) + leaf(x, 2) * 3 ? (leaf(x, y) < 0.3 ? P.rockDark : leaf(x + 7, y) < 0.25 ? P.rockLight : P.rock) : null));
    const r = rng(12);
    for (const off of [2, 14, 27, 40]) for (let x = 62 + off; x < W; ) { const w = 11 + Math.floor(r() * 8), y = Math.round(ground(x + w / 2)) + off - 7, h = 14; if (y < H) { cube(c, x, y, w, h, r() < 0.14 ? P.ochre : r() < 0.1 ? "#f3b8b0" : P.white); if (r() < 0.8) { c.rect(x + 3, y + 6, 3, 7, r() < 0.7 ? P.blue : "#7a5a4a"); c.set(x + 4, y + 5, P.blueDark); } c.rect(x + w - 6, y + 4, 2, 3, P.blueDark); } x += w + Math.floor(r() * 3); }
    // churches
    for (const [x, y, s] of [[98, 62, 1], [142, 44, 1.25], [186, 62, 1.1]] as const) { const w = Math.round(9 * s); cube(c, x - w, y, w * 2 + 1, 16); dome(c, x, y - 1, Math.round(8 * s), Math.round(9 * s), P.blue, P.blueLight, P.blueDark); const t = y - 1 - Math.round(9 * s); c.rect(x, t - 5, 1, 5, P.white); c.hline(x - 1, x + 1, t - 3, P.white); c.rect(x - 1, y + 6, 3, 10, P.blue); c.set(x, y + 5, P.blue); }
    // bell arch
    c.rect(162, 32, 15, 24, P.white); c.rect(174, 32, 3, 24, P.shade); c.hline(161, 177, 48, P.shadeDark); c.rect(167, 51, 3, 5, P.blue); for (const x of [165, 170]) { c.rect(x, 38, 3, 6, P.blueLight); c.set(x + 1, 37, P.blueLight); c.set(x + 1, 40, "#e0b64a"); c.set(x + 1, 41, "#e0b64a"); } c.rect(167, 26, 5, 6, P.white); c.rect(169, 27, 1, 4, P.blueLight); c.rect(169, 21, 1, 4, P.white); c.hline(168, 170, 23, P.white);
    foliage(c, 4, 214, 96, 13, [P.pink, P.pinkLight, P.pinkDark, P.leaf]); foliage(c, 9, 120, 94, 7, [P.pink, P.pinkLight, P.pinkDark, P.leaf]); foliage(c, 5, 74, 100, 6, [P.pink, P.pinkLight, P.pinkDark, P.leaf]);
    sailboat(c, 10, 84, 20, 20, "#7a4a3a", "#fdf6ea", "#fdf6ea"); sailboat(c, 50, 76, 9, 9, "#643f3a", "#fdf6ea", "#ffe9d0"); birds(c, 16, 60, 10, 130, 30, 5, "#6a4a70");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#f9b878"); c.rect(x, y + 12, w, h - 12, P.sea); c.rect(x + 3, y + 10, 14, h - 10, P.white); c.rect(x + 14, y + 10, 3, h - 10, P.shade); dome(c, x + 10, y + 9, 6, 6, P.blue, P.blueLight, P.blueDark); c.rect(x + 10, y, 1, 3, P.white); c.hline(x + 9, x + 11, y + 1, P.white); c.rect(x + 9, y + 13, 3, h - 13, P.blue);
  },
};
