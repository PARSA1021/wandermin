import type { PostcardScene } from "../template";
import { W, birds, cloud, people, reflection, sailboat, sky, spire, townhouses, water, type TownhouseStyle } from "./common";

/** Copenhagen: Nyhavn's painted houses, wooden ships' masts, café parasols and a city bike. */
const P = {
  sky: ["#78a8cc", "#a4c6da", "#cfe0e0", "#f3e8d0"], cloud: "#fdf9ef", cloudShade: "#d9e2e2", quay: "#c4b59c", quayDark: "#94866e",
  water: "#4c7f8e", waterLight: "#a9cbcb", waterDark: "#38646f",
};
const NYHAVN: TownhouseStyle = {
  facades: ["#e2b03c", "#c9513a", "#4f86a8", "#efe0bc", "#e58a4a", "#7aa07a", "#d97a6a", "#f0c860"], shade: "#8a6a4a", window: "#3d4a5a", sill: "#fdf9ef",
  roof: "mansard", roofColor: "#a4503a", roofDark: "#7a3a2e", awnings: ["#c8432f", "#3a5a8a", "#4f7a5a"], door: "#4a3428", widths: [14, 19], heights: [32, 42], floorH: 7,
};
export const copenhagenScene: PostcardScene = {
  cityId: "copenhagen", accent: "#c0392f",
  description: "Pixel-art view of Nyhavn in Copenhagen: tall painted townhouses in yellow, red and blue, wooden sailing ships moored along the canal, café parasols, Danish flags and people on the quay.",
  draw(c) {
    sky(c, P.sky, 80); cloud(c, 14, 70, 14, P.cloud, P.cloudShade, 3); cloud(c, 100, 150, 22, P.cloud, P.cloudShade);
    spire(c, 40, 40, 32, 3, "#5f9a86", "#47786a", "#e0b64a");
    townhouses(c, 26, -4, W + 6, 82, NYHAVN);
    c.rect(0, 82, W, 7, P.quay); c.hline(0, W, 88, P.quayDark); c.hline(0, W, 82, "#ddd0b8");
    for (let i = 0; i < 9; i++) { const x = 10 + i * 24, col = ["#f3ead8", "#c8432f", "#e2b84a"][i % 3]!; c.hline(x - 5, x + 5, 80, col); c.hline(x - 3, x + 3, 79, col); c.set(x, 78, col); c.rect(x, 81, 1, 5, "#6a4a3a"); c.hline(x - 3, x + 3, 85, "#a4633a"); }
    people(c, 41, 87, 2, 220, 26, ["#3a5a8a", "#c8432f", "#e2b84a", "#f3ead8", "#4f7a5a", "#e58a9a"]);
    water(c, 89, P.water, P.waterLight, P.waterDark, 27);
    for (const [x, col] of [[18, "#e2b03c"], [54, "#c9513a"], [92, "#4f86a8"], [128, "#e58a4a"], [168, "#efe0bc"], [204, "#c9513a"]] as const) reflection(c, x, 8, 91, col, 0.3);
    sailboat(c, 8, 95, 48, 58, "#6a3f2c", "#e2b84a"); sailboat(c, 84, 97, 58, 66, "#2f4a6a", "#f3ead8"); sailboat(c, 166, 95, 46, 50, "#4f6a4a", "#c8432f");
    for (const [x, y] of [[29, 38], [110, 32], [186, 46]] as const) { c.rect(x + 1, y, 7, 5, "#c8432f"); c.hline(x + 1, x + 7, y + 2, "#fdf9ef"); c.rect(x + 3, y, 1, 5, "#fdf9ef"); }
    birds(c, 15, 60, 6, 170, 26, 5, "#6a7a8a");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#cfe0e0"); ["#e2b03c", "#c9513a", "#4f86a8", "#efe0bc"].forEach((col, i) => { const a = x + i * 5, t = y + 5 + (i % 2) * 2; c.rect(a, t, 5, h, col); c.hline(a, a + 4, t - 1, "#7a3a2e"); c.hline(a + 1, a + 3, t - 2, "#a4503a"); for (let v = t + 2; v < y + 14; v += 3) { c.set(a + 1, v, "#3d4a5a"); c.set(a + 3, v, "#3d4a5a"); } });
    c.rect(x, y + h - 3, w, 3, P.water); c.hline(x + 5, x + 14, y + h - 3, "#6a3f2c"); c.rect(x + 10, y + 3, 1, 12, "#5a4030");
  },
};
