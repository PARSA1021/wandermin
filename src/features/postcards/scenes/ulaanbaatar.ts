import { type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { birds, cloud, leaf, ridge, roof, sky } from "./common";

/** Ulaanbaatar: white gers and horses on the open steppe, Gandan Monastery's gilded roofs and an endless sky. */
const P = {
  sky: ["#2f6fc0", "#4f94d8", "#86bce6", "#c8e0e8", "#f3ecd0"], cloud: "#ffffff", cloudShade: "#c4d8ea", far: "#8a9ac0", mid: "#8fa070", midDark: "#70845a", grass: "#a8b85a", grassLight: "#c8d078", grassDark: "#82984a",
  white: "#fbf8ee", shade: "#d4d2ce", dark: "#a8a4a4", orange: "#e0702c", blue: "#2f5fb0", gold: "#e8b840", goldDark: "#b88428", red: "#a8342c", smoke: "#e4e8f0",
};
function ger(c: PixelCanvas, cx: number, base: number, r: number) {
  const wall = Math.round(r * 0.62); c.rect(cx - r, base - wall, r * 2 + 1, wall, P.white); c.rect(cx + r - Math.round(r * 0.4), base - wall, Math.round(r * 0.4) + 1, wall, P.shade);
  const h = Math.round(r * 0.55); for (let k = 0; k < h; k++) { const hw = Math.round(r + 1 - (k / h) * (r - 2)); c.hline(cx - hw, cx + hw, base - wall - 1 - k, P.white); c.hline(cx + Math.round(hw * 0.4), cx + hw, base - wall - 1 - k, P.shade); }
  c.hline(cx - r, cx + r, base - wall, P.dark); c.hline(cx - r, cx + r, base - Math.round(wall * 0.45), P.blue); c.rect(cx - 2, base - wall + 1, 5, wall - 1, P.orange); c.rect(cx, base - wall + 2, 1, wall - 3, P.gold); c.hline(cx - r, cx + r, base, P.grassDark);
  c.rect(cx - 1, base - wall - h - 4, 1, 4, "#5a5458"); for (let k = 0; k < 9; k++) c.set(cx - 1 + Math.round(k * 0.7 + Math.sin(k)), base - wall - h - 5 - k, P.smoke);
}
function horse(c: PixelCanvas, x: number, y: number, body: string, mane: string, rider?: string) {
  c.rect(x, y - 6, 9, 3, body); c.line(x + 8, y - 6, x + 10, y - 9, body, 2); c.rect(x + 10, y - 9, 3, 2, body); c.set(x + 8, y - 8, mane); c.set(x + 9, y - 10, mane); for (const d of [0, 2, 6, 8]) c.rect(x + d, y - 3, 1, 4, d % 4 ? mane : body); c.line(x - 1, y - 6, x - 3, y - 3, mane);
  if (rider) { c.rect(x + 3, y - 10, 3, 4, rider); c.hline(x + 3, x + 5, y - 8, P.gold); c.set(x + 4, y - 11, "#e3b48f"); c.hline(x + 3, x + 5, y - 12, P.red); c.set(x + 4, y - 13, P.gold); c.line(x + 6, y - 9, x + 12, y - 16, "#6a4a34"); }
}
export const ulaanbaatarScene: PostcardScene = {
  cityId: "ulaanbaatar", accent: "#2f5fb0", windowFocus: [112, 72],
  description: "Pixel-art view of the Mongolian steppe by Ulaanbaatar: white gers with orange doors, a rider with a lasso pole and grazing horses, a stone cairn with blue silk scarves, the golden roofs of Gandan Monastery and a huge blue sky.",
  draw(c) {
    sky(c, P.sky, 70); for (const [a, b, y, t] of [[6, 70, 18, 5], [18, 54, 12, 4], [84, 146, 28, 4], [98, 130, 23, 3], [150, 178, 14, 3], [0, 34, 40, 3], [164, 222, 44, 3]] as const) cloud(c, a, b, y, P.cloud, P.cloudShade, t);
    birds(c, 71, 124, 8, 140, 14, 1, "#4a3a34"); c.hline(126, 134, 10, "#4a3a34"); c.set(130, 11, "#4a3a34"); c.set(125, 9, "#4a3a34"); c.set(135, 9, "#4a3a34");
    ridge(c, (x) => 60 - Math.max(0, 11 - Math.abs(x - 40) * 0.2) - Math.max(0, 13 - Math.abs(x - 168) * 0.2) + Math.sin(x / 8), P.far); ridge(c, (x) => 66 - Math.sin(x / 30 + 1) * 4, P.mid, P.midDark, P.midDark, 0.18);
    // monastery
    c.rect(146, 52, 46, 18, P.white); c.rect(186, 52, 6, 18, P.shade); for (let x = 149; x < 188; x += 6) c.rect(x, 58, 3, 6, P.red); c.hline(146, 191, 54, P.red); roof(c, 169, 45, 7, 14, 26, "#4f8a6a", P.gold, "#6aa884"); c.rect(156, 36, 27, 9, P.red); for (let x = 158; x < 182; x += 5) c.rect(x, 38, 2, 5, P.gold); roof(c, 169, 29, 7, 5, 17, P.gold, P.goldDark, "#f8dc80"); c.rect(169, 24, 1, 5, P.gold); c.disc(169, 26, 1, P.gold);
    c.paint((x, y) => { const t = 70 + Math.sin(x / 26) * 2; if (y < t) return null; const g = leaf(x, y * 2); return g < 0.12 ? P.grassDark : g > 0.88 ? P.grassLight : P.grass; }); c.paint((x, y) => (Math.abs(x - (150 - (y - 70) * 1.6 + Math.sin(y / 5) * 4)) < 1 + (y - 70) * 0.09 ? "#d8c48a" : null), 0, 72);
    ger(c, 58, 82, 13); ger(c, 24, 88, 17); ger(c, 96, 78, 9); ger(c, 206, 86, 14);
    // ovoo with blue scarves
    c.paint((x, y) => (y > 104 - (12 - Math.abs(x - 184) * 0.9) && Math.abs(x - 184) < 13 && y < 105 ? (leaf(x, y) < 0.5 ? "#9a948c" : "#77716c") : null), 168, 90); for (const [x, h] of [[180, 14], [184, 19], [188, 13]] as const) c.line(184, 93, x, 93 - h, "#6a4a34"); for (const [x, y] of [[180, 80], [183, 76], [185, 82], [187, 84], [181, 87], [189, 90]] as const) { c.hline(x, x + 5, y, "#3f8ae0"); c.hline(x + 2, x + 7, y + 1, "#2f6fc8"); }
    horse(c, 118, 98, "#8a5434", "#4a2e24", P.blue); horse(c, 84, 103, "#5a3c30", "#33241f"); horse(c, 64, 98, "#d8b88a", "#8a6a4a"); horse(c, 146, 90, "#f3ead8", "#a89a88"); horse(c, 100, 90, "#8a5434", "#4a2e24");
    for (const [x, y] of [[8, 101], [16, 104], [24, 100], [34, 103], [42, 105]] as const) { c.rect(x, y - 2, 5, 3, "#fbf8ee"); c.set(x + 5, y - 2, "#33303a"); c.set(x, y + 1, "#33303a"); c.set(x + 4, y + 1, "#33303a"); }
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#86bce6"); c.rect(x, y + 13, w, h - 13, P.grass); c.rect(x + 3, y + 9, 14, 6, P.white); c.rect(x + 13, y + 9, 4, 6, P.shade); for (let k = 0; k < 4; k++) c.hline(x + 3 + k * 2, x + 16 - k * 2, y + 8 - k, P.white); c.hline(x + 3, x + 16, y + 12, P.blue); c.rect(x + 9, y + 10, 3, 5, P.orange);
  },
};
