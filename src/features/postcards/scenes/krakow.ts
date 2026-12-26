import type { PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, birds, cloud, lamp, people, sky, spire, townhouses, type TownhouseStyle } from "./common";

/** Kraków: St Mary's two uneven towers, the Cloth Hall arcades and a horse carriage on the main square. */
const P = {
  sky: ["#5f93c4", "#8fb4d2", "#c4d6dc", "#f3e6c6"], cloud: "#fdf8ec", cloudShade: "#d3dcdc", brick: "#b8583e", brickLight: "#d0745a", brickDark: "#8a3c30", window: "#3f3038", trim: "#efe0c0",
  copper: "#5f9a86", dark: "#3a3a44", gold: "#f0c24a", hall: "#ecc878", hallShade: "#c29a52", hallTrim: "#fbf0d4", roof: "#a84a34", square: "#c9bba4", squareDark: "#a99a84", squareLight: "#ddd2be",
};
const KAMIENICE: TownhouseStyle = {
  facades: ["#efd9a8", "#e3a878", "#cfd8bc", "#e8c06a", "#e9b8a4", "#c9d3da"], shade: "#a4896a", window: "#4a4450", sill: "#fdf8ec", roof: "gable", roofColor: "#a84a34", roofDark: "#7f3828",
  awnings: ["#c8432f", "#f3ead8", "#4f7a5a"], door: "#5a3a2a", widths: [13, 18], heights: [22, 29], floorH: 6,
};
function stMary(c: PixelCanvas) {
  // nave and gable between the towers
  c.rect(26, 50, 48, 36, P.brick); for (let k = 0; k < 15; k++) c.hline(36 + Math.floor(k * 0.9), 62 - Math.floor(k * 0.9), 49 - k, P.brick); c.rect(47, 52, 5, 22, P.window); for (let y = 54; y < 73; y += 4) c.set(49, y, "#8fb4d2"); c.rect(45, 76, 9, 10, P.trim); c.rect(47, 78, 5, 8, P.window);
  const tower = (x: number, top: number, w: number) => { c.rect(x, top, w, 86 - top, P.brick); c.rect(x + w - 4, top, 4, 86 - top, P.brickDark); c.rect(x, top, 1, 86 - top, P.brickLight); for (let y = top + 4; y < 80; y += 9) { c.rect(x + 4, y, 2, 5, P.window); c.rect(x + w - 7, y, 2, 5, P.window); c.hline(x, x + w - 1, y + 7, P.brickDark); } };
  tower(22, 28, 15); tower(60, 36, 16);
  // taller tower: crown of turrets round a needle spire
  spire(c, 29, 27, 24, 5, P.dark, "#26262e", P.gold); for (const x of [22, 25, 33, 36]) { spire(c, x, 27, 10, 1, P.dark, "#26262e"); } c.hline(26, 32, 15, P.gold); c.set(27, 14, P.gold); c.set(31, 14, P.gold);
  // lower tower: Renaissance helmet
  for (let k = 0; k < 7; k++) c.hline(61 + Math.floor(k / 2), 74 - Math.floor(k / 2), 35 - k, P.copper); c.rect(65, 23, 6, 6, P.trim); c.rect(67, 24, 2, 4, P.window); for (let k = 0; k < 5; k++) c.hline(65 + Math.floor(k / 2), 70 - Math.floor(k / 2), 22 - k, P.copper); c.rect(68, 13, 1, 5, P.gold);
}
function clothHall(c: PixelCanvas) {
  c.rect(92, 58, 106, 28, P.hall); c.hline(92, 197, 70, P.hallTrim); c.rect(92, 84, 106, 2, P.hallShade);
  for (let k = 0; k < 6; k++) c.hline(94 + k, 195 - k, 52 - k, P.roof); c.rect(92, 53, 106, 5, P.hallTrim);
  for (let x = 93; x < 198; x += 7) { c.rect(x, 50, 3, 4, P.hallTrim); c.set(x + 1, 49, P.hallTrim); c.set(x + 1, 48, P.hallShade); }
  for (let x = 96; x < 194; x += 9) { c.rect(x + 1, 61, 3, 6, "#5a4a44"); c.rect(x, 76, 6, 10, "#5a4438"); c.hline(x + 1, x + 4, 75, "#5a4438"); c.hline(x + 2, x + 3, 74, "#5a4438"); c.set(x + 3, 79, P.gold); }
  c.rect(138, 42, 15, 44, P.hall); c.rect(150, 42, 3, 44, P.hallShade); for (let k = 0; k < 6; k++) c.hline(138 + k, 152 - k, 41 - k, P.hallTrim); c.rect(142, 47, 7, 9, "#5a4a44"); c.rect(141, 72, 9, 14, "#5a4438"); c.disc(145, 73, 3, "#5a4438");
}
export const krakowScene: PostcardScene = {
  cityId: "krakow", accent: "#a83a34", windowFocus: [62, 48],
  description: "Pixel-art view of Kraków's main square: the red-brick towers of St Mary's Basilica, one crowned with a golden ring, the yellow arcades of the Cloth Hall, flower stalls, pigeons and a horse carriage.",
  draw(c) {
    sky(c, P.sky, 78); cloud(c, 88, 134, 18, P.cloud, P.cloudShade, 3); cloud(c, 140, 172, 30, P.cloud, P.cloudShade); cloud(c, 0, 16, 20, P.cloud, P.cloudShade);
    townhouses(c, 91, -5, 24, 86, KAMIENICE); townhouses(c, 94, 74, W + 6, 86, KAMIENICE); stMary(c); clothHall(c);
    c.rect(0, 86, W, H - 86, P.square); for (let y = 87; y < H; y += 3) for (let x = (y % 2) * 3; x < W; x += 6) c.set(x, y, (x + y) % 4 ? P.squareDark : P.squareLight); c.hline(0, W, 86, P.squareDark);
    // carriage
    const hx = 128, hy = 101; c.rect(hx, hy - 7, 11, 4, "#8a5a3a"); c.rect(hx + 10, hy - 11, 3, 5, "#8a5a3a"); c.rect(hx + 12, hy - 11, 3, 2, "#8a5a3a"); for (const d of [0, 3, 8, 10]) c.rect(hx + d, hy - 3, 1, 4, "#5f3d28"); c.line(hx - 1, hy - 7, hx - 3, hy - 3, "#5f3d28"); c.set(hx + 11, hy - 12, "#c8432f"); c.hline(hx - 14, hx, hy - 5, "#5a3a2a");
    c.polygon([[hx - 32, hy - 9], [hx - 10, hy - 9], [hx - 13, hy - 2], [hx - 29, hy - 2]], "#8a2f34"); c.hline(hx - 32, hx - 10, hy - 9, P.gold); for (let k = 0; k < 5; k++) c.hline(hx - 32, hx - 24 + k, hy - 15 + k, "#33303a"); for (const w of [hx - 28, hx - 14]) { c.disc(w, hy, 3, "#5a3a2a"); c.disc(w, hy, 1, P.gold); } people(c, 5, hy - 7, hx - 13, hx - 12, 1, ["#33303a"]);
    // flower stalls and pigeons
    for (const x of [28, 48, 176]) { for (let k = 0; k < 4; k++) c.hline(x + 6 - k * 2, x + 8 + k * 2, 89 + k, k % 2 ? "#fbf6ea" : "#c8432f"); c.rect(x, 93, 1, 7, "#5a3a2a"); c.rect(x + 14, 93, 1, 7, "#5a3a2a"); for (let i = 1; i < 14; i++) { c.set(x + i, 97, ["#e0508a", "#f0c24a", "#fbf6ea", "#a86ac0"][i % 4]!); c.set(x + i, 98, i % 2 ? "#4f7a4a" : "#e0508a"); c.set(x + i, 99, "#7a5a3a"); } }
    for (const [x, y] of [[74, 103], [79, 105], [84, 102], [160, 105], [165, 103], [204, 104]] as const) { c.hline(x, x + 1, y, "#7d8794"); c.set(x + 2, y - 1, "#5a6470"); } people(c, 92, 94, 2, 218, 18, ["#34406a", "#c8432f", "#e2b84a", "#fbf6ea", "#4f7a5a"]); people(c, 95, 106, 4, 90, 5, ["#34406a", "#c8432f", "#4f7a5a"]); for (const x of [82, 204]) lamp(c, x, 100, 14, "#3a3a44", "#ffe6a0"); birds(c, 93, 84, 24, 140, 40, 6, "#5a6470");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#c4d6dc"); c.rect(x + 4, y + 7, 5, h - 7, P.brick); c.rect(x + 11, y + 9, 5, h - 9, P.brick); c.rect(x + 8, y + 12, 4, h - 12, P.brickDark); spire(c, x + 6, y + 6, 6, 2, P.dark, P.dark, P.gold); c.hline(x + 5, x + 7, y + 3, P.gold); c.hline(x + 11, x + 15, y + 8, P.copper); c.hline(x + 12, x + 14, y + 7, P.copper); c.rect(x + 13, y + 5, 1, 2, P.copper); for (const a of [6, 13]) for (let b = y + 10; b < y + 17; b += 3) c.set(x + a, b, P.window);
  },
};
