import type { PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, birds, cloud, lamp, leaf, people, ridge, sky, spire, townhouses, treeRow, windows, type TownhouseStyle } from "./common";

/** Edinburgh: the castle on its crag, Victorian tenements, the Scott Monument and heather hills at dusk. */
const P = {
  sky: ["#5a5f86", "#8a7f9c", "#c49c9c", "#efc08e", "#f7dba4"], cloud: "#f4d3b4", cloudShade: "#b58f98", hill: "#8a6f86", hillLight: "#a8879a", crag: "#5f574f", cragLight: "#857a6c", cragDark: "#433d3a",
  stone: "#8f7f6a", stoneDark: "#6a5d50", stoneLight: "#b09c80", slate: "#474654", lit: "#ffd777", green: "#6f8a4a", greenDark: "#4d6a3c", greenLight: "#90a85a", soot: "#3f3a3c", street: "#7a7068",
};
const TENEMENT: TownhouseStyle = {
  facades: ["#a08a6a", "#8f7a62", "#b39a74", "#84705c"], shade: "#5a4c42", window: "#ffd777", sill: "#c9b48e", roof: "gable", roofColor: "#474654", roofDark: "#33323e",
  awnings: ["#7f2f3a", "#2f4f4a", "#34406a"], door: "#33323e", widths: [13, 18], heights: [20, 28], floorH: 6,
};
function castle(c: PixelCanvas) {
  c.paint((x, y) => { const d = Math.max(0, Math.abs(x - 77) - 40), top = 48 + d * 1.5 + d * d * 0.03 + leaf(x, 1) * 2; return x > 8 && x < 146 && y > top ? (leaf(x, y) < 0.3 ? P.cragDark : leaf(x + 9, y) < 0.3 ? P.cragLight : P.crag) : null; }, 0, 40, W - 1, 92);
  c.rect(38, 38, 78, 10, P.stone); c.rect(38, 47, 78, 2, P.stoneDark); for (let x = 38; x < 116; x += 4) c.rect(x, 36, 2, 2, P.stone);
  const block = (x: number, y: number, w: number, h: number) => { c.rect(x, y, w, h, P.stone); c.rect(x + w - 3, y, 3, h, P.stoneDark); c.rect(x, y, 1, h, P.stoneLight); windows(c, x, x + 3, y + 4, w - 6, h - 5, P.lit, P.soot, 0.45, 4, 5); };
  block(46, 24, 22, 16); for (let k = 0; k < 6; k++) c.hline(46 + k, 67 - k, 23 - k, P.slate); block(70, 20, 16, 20); for (let x = 70; x < 86; x += 3) c.rect(x, 18, 2, 2, P.stone); block(88, 28, 22, 12); for (let k = 0; k < 5; k++) c.hline(88 + k, 109 - k, 27 - k, P.slate);
  c.disc(110, 40, 7, P.stone); c.rect(103, 40, 15, 9, P.stone); c.rect(114, 38, 4, 11, P.stoneDark); for (let x = 103; x < 118; x += 4) c.rect(x, 32, 2, 3, P.stone);
  c.rect(78, 9, 1, 9, P.soot); c.rect(79, 9, 8, 5, "#2f5a9a"); c.line(79, 9, 86, 13, "#f7f3e8"); c.line(79, 13, 86, 9, "#f7f3e8");
}
export const edinburghScene: PostcardScene = {
  cityId: "edinburgh", accent: "#5f3f78", windowFocus: [84, 40],
  description: "Pixel-art view of Edinburgh at dusk: the castle with lit windows and a Scottish flag on its dark crag, heather hills, stone tenements with glowing windows, the Scott Monument, a maroon bus and a piper.",
  draw(c) {
    sky(c, P.sky, 70); cloud(c, 4, 48, 20, P.cloud, P.cloudShade, 3); cloud(c, 112, 164, 16, P.cloud, P.cloudShade, 3); cloud(c, 130, 158, 28, P.cloud, P.cloudShade);
    ridge(c, (x) => 56 - Math.max(0, 14 - Math.abs(x - 186) * 0.32) + Math.sin(x / 13) * 2, P.hill, P.hillLight, P.hillLight, 0.15);
    castle(c); c.paint((x, y) => { const t = 74 + Math.sin(x / 17) * 2; return y > t ? (leaf(x, y) < 0.25 ? P.greenDark : leaf(x + 5, y) < 0.2 ? P.greenLight : P.green) : null; });
    treeRow(c, 6, 82, "#6f7a3c", "#a89a4a", "#4d5a34", -4, 120, 0.9);
    // Scott Monument
    c.rect(140, 56, 17, 36, P.soot); c.rect(144, 74, 9, 18, "#8a7f9c"); c.disc(148, 74, 4, "#8a7f9c"); c.rect(147, 82, 3, 10, "#e8e2d4"); spire(c, 148, 56, 36, 6, P.soot, "#2b282c", "#f7dba4"); for (const x of [139, 144, 152, 157]) spire(c, x, 58, 13, 1, P.soot, "#2b282c");
    townhouses(c, 71, 164, W + 6, 92, TENEMENT); townhouses(c, 74, -5, 34, 94, TENEMENT);
    c.rect(0, 92, W, H - 92, P.street); c.hline(0, W, 92, "#a59a8c"); for (let x = 0; x < W; x += 3) c.set(x, 96 + (x % 5), "#645b55");
    // bus
    c.rect(64, 84, 34, 16, "#7f2f3a"); c.rect(64, 91, 34, 2, "#f3ead8"); for (let x = 66; x < 95; x += 5) { c.rect(x, 86, 4, 3, P.lit); c.rect(x, 94, 4, 3, P.lit); } c.disc(71, 100, 2, "#2b282c"); c.disc(91, 100, 2, "#2b282c");
    // piper
    c.set(118, 93, "#e3b48f"); c.rect(117, 90, 3, 3, P.soot); c.rect(117, 94, 3, 4, "#2f3a5a"); c.rect(116, 98, 5, 3, "#a83a3a"); c.set(116, 99, "#2f6a4a"); c.set(119, 98, "#2f6a4a"); c.rect(117, 101, 1, 3, "#f3ead8"); c.rect(119, 101, 1, 3, "#f3ead8"); c.rect(120, 94, 3, 3, "#2f6a4a"); c.line(120, 93, 124, 87, P.soot); c.line(119, 93, 122, 86, P.soot);
    people(c, 72, 104, 4, 216, 16, ["#34406a", "#7f2f3a", "#d8a84a", "#4d6a3c", "#b59a7a"]); for (const x of [46, 130, 178]) lamp(c, x, 100, 14, "#2b282c", P.lit); birds(c, 73, 10, 24, 40, 38, 4, "#3f3a3c");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#e6c3b0"); c.paint((a, b) => (b > y + 9 + Math.abs(a - x - 9) * 0.5 ? P.crag : null), x, y, x + w - 1, y + h - 1); c.rect(x + 4, y + 6, 12, 5, P.stone); c.rect(x + 7, y + 3, 5, 4, P.stoneDark); for (let i = x + 4; i < x + 16; i += 3) c.set(i, y + 5, P.stone); c.set(x + 9, y + 5, P.lit); c.rect(x + 9, y, 1, 3, P.soot); c.rect(x + 10, y, 3, 2, "#2f5a9a");
  },
};
