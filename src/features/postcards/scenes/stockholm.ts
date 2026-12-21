import type { PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, birds, cloud, dome, people, reflection, sailboat, sky, spire, townhouses, treeRow, water, type TownhouseStyle } from "./common";

/** Stockholm: City Hall's brick tower with three gold crowns, Riddarholmen's iron spire and Gamla Stan on the water. */
const P = {
  sky: ["#7aa0c4", "#a3bfd2", "#d8d3cc", "#f5d8ae", "#f7c98e"], cloud: "#fdf1de", cloudShade: "#e2c6b4", brick: "#a8503c", brickDark: "#7f382e", brickLight: "#c26a4e",
  copper: "#5fa08a", copperLight: "#86bda4", copperDark: "#41786a", gold: "#f0c24a", window: "#3d3440", iron: "#3a3f4a", quay: "#a89a86", quayDark: "#7d705e",
  water: "#456f92", waterLight: "#e0c8a8", waterDark: "#33587a",
};
const GAMLA_STAN: TownhouseStyle = {
  facades: ["#dc8a3e", "#c86a3c", "#e6b04e", "#efd9a8", "#b9503a", "#e39a5a"], shade: "#8f5a36", window: "#3d3440", sill: "#fdf1de",
  roof: "gable", roofColor: "#6f4438", roofDark: "#54342c", door: "#4a3428", widths: [11, 15], heights: [24, 32], floorH: 6,
};
function cityHall(c: PixelCanvas) {
  c.rect(4, 56, 66, 26, P.brick); c.rect(4, 80, 66, 2, P.brickDark); for (let k = 0; k < 4; k++) c.hline(4 + k, 69 - k, 55 - k, P.copper);
  for (let x = 7; x < 50; x += 5) { c.rect(x, 60, 2, 6, P.window); c.rect(x, 72, 3, 9, P.window); c.set(x + 1, 71, P.window); }
  c.rect(50, 24, 18, 58, P.brick); c.rect(64, 24, 4, 58, P.brickDark); c.rect(50, 24, 1, 58, P.brickLight);
  for (let y = 34; y < 78; y += 9) { c.rect(55, y, 1, 4, P.window); c.rect(60, y, 1, 4, P.window); }
  c.hline(49, 68, 24, P.copperDark); c.rect(53, 15, 12, 9, P.copper); for (let x = 54; x < 65; x += 3) c.rect(x, 17, 2, 6, P.window);
  dome(c, 59, 14, 5, 4, P.copper, P.copperLight, P.copperDark); c.rect(59, 5, 1, 6, P.gold); for (const x of [57, 59, 61]) { c.set(x, 4, P.gold); c.set(x, 3, P.gold); }
}
export const stockholmScene: PostcardScene = {
  cityId: "stockholm", accent: "#2f5f94",
  description: "Pixel-art view of Stockholm in low evening sun: the red-brick City Hall tower topped by three gold crowns, the iron spire of Riddarholmen Church, ochre Gamla Stan houses and white boats on the water.",
  draw(c) {
    sky(c, P.sky, 80); cloud(c, 76, 122, 16, P.cloud, P.cloudShade, 3); cloud(c, 2, 34, 28, P.cloud, P.cloudShade); cloud(c, 150, 180, 30, P.cloud, P.cloudShade);
    // Riddarholmen church
    c.rect(116, 50, 13, 32, P.brick); c.rect(126, 50, 3, 32, P.brickDark); spire(c, 122, 49, 34, 5, P.iron, "#262a33", P.gold); for (let y = 24; y < 46; y += 4) c.set(122, y, "#8a93a0");
    c.rect(100, 62, 18, 20, P.brick); for (let k = 0; k < 6; k++) c.hline(100 + k, 117, 61 - k, "#54342c");
    // Storkyrkan and German church behind the roofs
    c.rect(158, 44, 9, 30, "#efd9a8"); dome(c, 162, 43, 4, 5, P.copper, P.copperLight, P.copperDark); c.rect(162, 34, 1, 4, P.gold);
    townhouses(c, 63, 132, W + 6, 82, GAMLA_STAN);
    cityHall(c); treeRow(c, 5, 82, "#7a9a5a", "#9cb870", "#55744a", 74, 104, 0.9);
    c.rect(0, 82, W, 4, P.quay); c.hline(0, W, 85, P.quayDark); people(c, 9, 84, 74, 220, 16, ["#2f5f94", "#f0c24a", "#c86a3c", "#fdf1de"]);
    water(c, 86, P.water, P.waterLight, P.waterDark, 64); reflection(c, 59, 9, 88, P.brick, 0.4); reflection(c, 122, 5, 88, P.iron, 0.35); reflection(c, 150, 10, 88, "#dc8a3e", 0.3); reflection(c, 190, 14, 88, "#e6b04e", 0.3);
    // archipelago steamer
    c.polygon([[82, 95], [140, 95], [135, 101], [86, 101]], "#fdf9ef"); c.hline(84, 137, 99, "#2f5f94"); c.rect(92, 90, 38, 5, "#fdf9ef"); for (let x = 94; x < 129; x += 4) c.rect(x, 92, 2, 2, P.window); c.rect(108, 83, 5, 7, "#f0c24a"); c.hline(108, 112, 83, P.window);
    sailboat(c, 172, 97, 22, 24, "#fdf9ef", "#a4633a", "#fdf9ef"); sailboat(c, 16, 98, 18, 20, "#fdf9ef", "#a4633a", "#f7e3c0"); birds(c, 7, 84, 24, 112, 44, 4, "#5a5a70");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#2f5f94"); for (const [dx, dy] of [[5, 5], [13, 5], [9, 11]] as const) { const a = x + dx, b = y + dy; c.rect(a - 3, b + 1, 7, 2, P.gold); for (const k of [-3, 0, 3]) { c.set(a + k, b, P.gold); c.set(a + k, b - 1, P.gold); } c.set(a - 1, b, P.gold); c.set(a + 1, b, P.gold); }
  },
};
