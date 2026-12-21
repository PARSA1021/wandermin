import { bayer, rng, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, birds, cloud, leaf, palm, people, ridge, sailboat, sky, treeRow } from "./common";

/** Nha Trang: a palm-lined bay, island hills joined by the sea cable car, and the Po Nagar brick towers. */
const P = {
  sky: ["#3f9ad8", "#74bce4", "#b4dfe8", "#f3efd4"], cloud: "#fdfdf6", cloudShade: "#d2e6ea", island: "#5f9a78", islandDark: "#3f7a60", far: "#8fb8b8",
  sea: "#1f8fb0", seaMid: "#3fb4c4", seaLight: "#8fe0d8", foam: "#f4fdf8", sand: "#f0dca4", sandDark: "#d8bd80", brick: "#b8603c", brickDark: "#8a402c", brickLight: "#d4825a", cable: "#5a6470",
};
function poNagar(c: PixelCanvas) {
  c.paint((x, y) => (x < 62 && y > 62 + (x / 62) ** 3 * 26 + leaf(x, 1) * 2 ? (leaf(x, y) < 0.35 ? P.islandDark : P.island) : null), 0, 58, 64, 92);
  const tower = (cx: number, base: number, w: number, tiers: number) => { let y = base, hw = w; for (let t = 0; t < tiers; t++) { const h = Math.round((t === 0 ? 1.5 : 0.8) * hw) + 2; c.rect(cx - hw, y - h, hw * 2 + 1, h, P.brick); c.rect(cx + hw - 2, y - h, 3, h, P.brickDark); c.rect(cx - hw, y - h, 1, h, P.brickLight); c.hline(cx - hw - 1, cx + hw + 1, y - h, P.brickLight); c.hline(cx - hw - 1, cx + hw + 1, y - h + 1, P.brickDark); if (t) { c.rect(cx - 1, y - h + 3, 3, Math.max(2, h - 4), P.brickDark); } y -= h; hw = Math.round(hw * 0.72); } c.rect(cx, y - 4, 1, 4, P.brickLight); c.rect(cx - 2, base - 10, 5, 10, "#5a2c24"); c.set(cx, base - 12, P.brickDark); c.hline(cx - 1, cx + 1, base - 11, "#5a2c24"); };
  tower(22, 65, 11, 4); tower(47, 74, 7, 3);
}
export const nhaTrangScene: PostcardScene = {
  cityId: "nha-trang", accent: "#c2602c", windowFocus: [120, 56],
  description: "Pixel-art view of Nha Trang on a bright day: a curved sandy beach with palms and straw parasols, turquoise water, green islands linked by a cable car, fishing boats and the red-brick Po Nagar towers on a hill.",
  draw(c) {
    sky(c, P.sky, 58); cloud(c, 60, 112, 12, P.cloud, P.cloudShade, 3); cloud(c, 124, 160, 24, P.cloud, P.cloudShade, 3); cloud(c, 2, 14, 10, P.cloud, P.cloudShade);
    ridge(c, (x) => 57 - Math.max(0, 9 - Math.abs(x - 92) * 0.35), P.far); c.paint((x, y) => { const t = 58 - Math.max(0, 25 - Math.abs(x - 190) * 0.52) + Math.sin(x / 5) * 1.2; return x > 138 && y > t ? (leaf(x, y) < 0.3 ? P.islandDark : P.island) : null; }, 130, 24, W - 1, 60);
    c.gradient(59, 86, [P.sea, P.seaMid, P.seaLight]); c.rect(0, 87, W, H - 87, P.seaLight); const r = rng(51); for (let i = 0; i < 40; i++) { const x = Math.floor(r() * W), y = 61 + Math.floor(r() * 22); c.hline(x, x + 2 + Math.floor(r() * 6), y, y > 74 ? P.foam : P.seaLight); }
    // cable car
    for (const [x, y] of [[82, 30], [122, 25], [160, 30]] as const) { c.line(x, y, x - 4, 66, P.cable); c.line(x, y, x + 4, 66, P.cable); for (let k = y + 8; k < 64; k += 8) c.hline(x - Math.round((k - y) / 10), x + Math.round((k - y) / 10), k, P.cable); c.hline(x - 3, x + 3, y, "#33404c"); }
    const pts: [number, number][] = [[46, 54], [82, 30], [122, 25], [160, 30], [190, 34]]; for (let i = 0; i < 4; i++) { const [ax, ay] = pts[i]!, [bx, by] = pts[i + 1]!; for (let x = ax; x <= bx; x++) { const t = (x - ax) / (bx - ax); c.set(x, Math.round(ay + (by - ay) * t + Math.sin(t * Math.PI) * 4), "#33404c"); } const t = 0.5, gx = Math.round(ax + (bx - ax) * t), gy = Math.round(ay + (by - ay) * t + 4); c.rect(gx, gy + 1, 1, 2, "#33404c"); c.rect(gx - 2, gy + 3, 6, 4, ["#e8503a", "#f0c24a", "#4f8ad0", "#e8503a"][i]!); c.hline(gx - 1, gx + 2, gy + 4, "#e8f4f8"); }
    poNagar(c); treeRow(c, 7, 88, "#4f8a5a", "#7ab070", "#356a48", -4, 66, 1);
    // beach curving in from the lower left
    const shore = (x: number) => 104 - 15 * Math.exp(-(((x - 30) / 90) ** 2)) - x * 0.02; c.paint((x, y) => { const s = shore(x); return y > s + 2 ? (bayer(x, y) < 0.12 ? P.sandDark : P.sand) : y > s ? P.foam : null; }, 0, 84);
    for (const [x, y] of [[62, 97], [84, 100], [108, 103], [40, 96]] as const) { for (let k = 0; k < 3; k++) c.hline(x - 1 - k * 2, x + 1 + k * 2, y - 8 + k, k === 2 ? "#b58a4a" : "#d8a85a"); c.rect(x, y - 5, 1, 6, P.brickDark); c.hline(x + 3, x + 7, y, "#e8503a"); c.set(x + 8, y - 1, "#e8503a"); }
    palm(c, 14, 104, 38, 0.9, ["#3f8a4a", "#5fa858", "#2f6a40"], "#8a6a4a", "#6a4e38", 12); palm(c, 30, 105, 28, 0.6, ["#3f8a4a", "#5fa858", "#2f6a40"], "#8a6a4a", "#6a4e38", 10); palm(c, 206, 108, 44, -0.9, ["#3f8a4a", "#5fa858", "#2f6a40"], "#8a6a4a", "#6a4e38", 13); palm(c, 220, 108, 34, -0.5, ["#3f8a4a", "#5fa858", "#2f6a40"], "#8a6a4a", "#6a4e38", 11); people(c, 52, 103, 48, 122, 8, ["#e8503a", "#4f8ad0", "#f0c24a", "#fdfdf6"]);
    // painted fishing boats and a coracle
    for (const [x, y, col] of [[132, 80, "#2f6fb0"], [160, 88, "#c8432f"]] as const) { c.polygon([[x, y], [x + 26, y - 2], [x + 22, y + 5], [x + 4, y + 5]], col); c.hline(x + 1, x + 24, y, "#f0c24a"); c.rect(x + 9, y - 6, 9, 6, "#fdf9ef"); c.rect(x + 11, y - 5, 5, 2, "#33404c"); c.rect(x + 20, y - 10, 1, 9, "#5a4030"); c.rect(x + 21, y - 10, 4, 3, "#d8322f"); } sailboat(c, 100, 68, 12, 12, "#fdfdf6", "#c2602c", "#fdfdf6"); birds(c, 53, 66, 20, 150, 22, 4, "#fdfdf6");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#b4dfe8"); c.rect(x, y + 12, w, 3, P.seaMid); c.rect(x, y + 15, w, h - 15, P.sand); c.rect(x + 3, y + 8, 7, 8, P.brick); c.rect(x + 4, y + 5, 5, 3, P.brickLight); c.rect(x + 5, y + 3, 3, 2, P.brick); c.set(x + 6, y + 2, P.brickLight); c.rect(x + 6, y + 12, 2, 4, "#5a2c24"); palm(c, x + 14, y + 16, 10, 0.1, ["#3f8a4a", "#5fa858"], "#8a6a4a", "#6a4e38", 5);
  },
};
