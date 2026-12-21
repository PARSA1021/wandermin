import { type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, birds, cloud, foliage, lanternString, leaf, people, ridge, sky, treeRow } from "./common";

/** Beijing: the Temple of Heaven's triple blue roof on marble terraces, the Great Wall on autumn ridges behind. */
const P = {
  sky: ["#6f9fce", "#9cc0dc", "#d0dcdc", "#f6e2bc", "#f8cf98"], cloud: "#fff8e8", cloudShade: "#e4d2c0", ridgeFar: "#9aa4b8", ridgeMid: "#b08a5a", ridgeDark: "#8a6a48", wall: "#cfc0a0", wallDark: "#94866c",
  roof: "#2f5fa8", roofLight: "#5a8ad0", roofDark: "#1f4078", gold: "#f0c24a", red: "#b8382c", redDark: "#842822", green: "#3f8a7a", marble: "#fbf6ea", marbleShade: "#d8d0c0", marbleDark: "#a89e8c", plaza: "#dccfb4", plazaDark: "#bcae92",
};
function temple(c: PixelCanvas) {
  const cx = 104;
  for (let t = 0; t < 3; t++) { const y = 92 - t * 6, hw = 62 - t * 9; c.rect(cx - hw, y - 5, hw * 2 + 1, 6, P.marble); c.hline(cx - hw, cx + hw, y, P.marbleDark); c.hline(cx - hw, cx + hw, y - 3, P.marbleShade); for (let x = cx - hw; x <= cx + hw; x += 4) { c.rect(x, y - 7, 1, 3, P.marble); c.set(x, y - 8, P.marbleShade); } c.hline(cx - hw, cx + hw, y - 6, P.marbleShade); }
  c.polygon([[cx - 9, 74], [cx + 10, 74], [cx + 16, 93], [cx - 15, 93]], P.marbleShade); for (let y = 75; y < 93; y += 2) c.hline(cx - 9 - Math.round((y - 74) * 0.3), cx + 9 + Math.round((y - 74) * 0.3), y, P.marble); c.rect(cx - 2, 75, 5, 18, "#c8bca4");
  const storey = (roofTop: number, topHalf: number, half: number, h: number, bodyHalf: number, bodyH: number) => {
    const eave = roofTop + h; c.rect(cx - bodyHalf, eave, bodyHalf * 2 + 1, bodyH, P.red); c.rect(cx + Math.round(bodyHalf * 0.5), eave, bodyHalf - Math.round(bodyHalf * 0.5) + 1, bodyH, P.redDark); c.rect(cx - bodyHalf, eave + 1, bodyHalf * 2 + 1, 2, P.green); for (let x = cx - bodyHalf + 1; x <= cx + bodyHalf; x += 3) c.set(x, eave + 2, P.gold);
    for (let k = 0; k < h; k++) { const hw = Math.round(topHalf + (half - topHalf) * (k / (h - 1)) ** 1.6); for (let x = cx - hw; x <= cx + hw; x++) { const u = (x - cx) / Math.max(1, hw); c.set(x, roofTop + k, (x + 200) % 3 === 0 ? P.roofDark : u < -0.35 ? P.roofLight : P.roof); } } c.hline(cx - half, cx + half, eave, P.gold);
  };
  storey(56, 22, 37, 8, 27, 11); for (let x = cx - 25; x <= cx + 25; x += 5) { c.rect(x, 67, 1, 8, P.gold); } c.rect(cx - 4, 67, 9, 8, "#5a1f1c"); storey(41, 15, 30, 8, 21, 7); storey(22, 2, 23, 12, 15, 7);
  c.rect(cx - 2, 18, 5, 4, P.gold); c.disc(cx, 16, 2, P.gold); c.set(cx, 13, P.gold); c.rect(cx - 5, 36, 11, 5, "#23407a"); c.rect(cx - 4, 37, 9, 3, P.roof); c.set(cx, 38, P.gold);
}
export const beijingScene: PostcardScene = {
  cityId: "beijing", accent: "#b8382c", windowFocus: [104, 50],
  description: "Pixel-art view of Beijing in autumn: the Temple of Heaven with its three blue-tiled round roofs on white marble terraces, the Great Wall winding over golden ridges behind, red lanterns, kites and visitors.",
  draw(c) {
    sky(c, P.sky, 72); cloud(c, 8, 50, 14, P.cloud, P.cloudShade, 3); cloud(c, 136, 172, 22, P.cloud, P.cloudShade, 3); cloud(c, 26, 58, 26, P.cloud, P.cloudShade);
    ridge(c, (x) => 52 - Math.max(0, 14 - Math.abs(x - 26) * 0.3) - Math.max(0, 14 - Math.abs(x - 184) * 0.3) + Math.sin(x / 6) * 1.6, P.ridgeFar); const top = (x: number) => 60 - Math.max(0, 12 - Math.abs(x - 8) * 0.34) - Math.max(0, 11 - Math.abs(x - 52) * 0.4) - Math.max(0, 15 - Math.abs(x - 200) * 0.36) - Math.max(0, 8 - Math.abs(x - 158) * 0.4);
    c.paint((x, y) => (y >= top(x) ? (leaf(x, y) < 0.25 ? P.ridgeDark : leaf(x + 3, y) < 0.18 ? "#c8783a" : P.ridgeMid) : null)); for (let x = 0; x < W; x++) { const y = Math.round(top(x)); c.rect(x, y - 2, 1, 4, P.wall); c.set(x, y + 2, P.wallDark); if (x % 3 === 0) c.set(x, y - 3, P.wall); } for (const x of [8, 52, 158, 200]) { const y = Math.round(top(x)); c.rect(x - 4, y - 9, 9, 11, P.wall); c.rect(x + 2, y - 9, 3, 11, P.wallDark); for (let k = -4; k < 5; k += 2) c.set(x + k, y - 10, P.wall); c.rect(x - 2, y - 6, 2, 3, P.wallDark); }
    treeRow(c, 91, 82, "#d89a3a", "#f0c85a", "#a8683a", -4, W + 6, 1.1); treeRow(c, 92, 88, "#4f7a58", "#7a9a68", "#365a44", -4, W + 6, 1);
    c.rect(0, 90, W, H - 90, P.plaza); for (let y = 92; y < H; y += 4) for (let x = (y % 8) * 2; x < W; x += 9) c.hline(x, x + 5, y, P.plazaDark); temple(c);
    foliage(c, 93, 14, 86, 15, ["#e0a83a", "#f8d468", "#b8783a", "#e8c04a"]); c.rect(14, 96, 2, 12, "#5a4038"); foliage(c, 94, 210, 88, 14, ["#d86a34", "#f0964a", "#a8462c", "#e8a03a"]); c.rect(210, 98, 2, 10, "#5a4038"); lanternString(c, 28, 64, 98, 3, ["#c8322c"]); for (const x of [28, 64]) c.rect(x, 96, 1, 12, "#842822"); lanternString(c, 150, 194, 98, 3, ["#c8322c"]); for (const x of [150, 194]) c.rect(x, 96, 1, 12, "#842822");
    people(c, 95, 104, 66, 148, 18, ["#34507a", "#c8432f", "#e2b84a", "#fbf6ea", "#4f7a5a"]); people(c, 96, 100, 80, 130, 7, ["#34507a", "#c8432f", "#4f7a5a"]); for (const [x, y, col] of [[142, 34, "#d8322f"], [66, 30, "#f0c24a"]] as const) { c.set(x, y - 2, col); c.hline(x - 1, x + 1, y - 1, col); c.hline(x - 2, x + 2, y, col); c.hline(x - 1, x + 1, y + 1, col); c.set(x, y + 2, col); c.set(x + 1, y + 4, col); c.set(x, y + 6, col); } birds(c, 97, 60, 8, 90, 20, 3, "#5a5a6a");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#f6e2bc"); const cx = x + 10; c.rect(cx - 7, y + 15, 15, 3, P.marble); for (const [t, a, b] of [[3, 1, 4], [7, 3, 6], [11, 4, 8]] as const) { for (let k = 0; k < 3; k++) c.hline(cx - Math.round(a + ((b - a) * k) / 2), cx + Math.round(a + ((b - a) * k) / 2), y + t + k, k === 2 ? P.roofDark : P.roof); c.hline(cx - a, cx + a, y + t + 3, P.red); } c.set(cx, y + 2, P.gold); c.set(cx, y + 1, P.gold);
  },
};
