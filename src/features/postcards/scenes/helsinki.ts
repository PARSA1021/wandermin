import { rng, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, birds, cloud, dome, lamp, people, sky, townhouses, water, type TownhouseStyle } from "./common";

/** Helsinki: the white cathedral and its green domes above the harbour, market tents, tram and ferry. */
const P = {
  sky: ["#6f9fc8", "#94bcd8", "#bcd6e2", "#e4e8de", "#f4ead0"], cloud: "#fbf7ee", cloudShade: "#d6dfe2",
  white: "#f4f1e8", shade: "#cfd0cc", line: "#a9adb0", window: "#5b6b7c", green: "#4f9a80", greenLight: "#7fbda2", greenDark: "#35725e", gold: "#e0b64a",
  quay: "#b9ad9a", quayDark: "#8f8474", water: "#4f86a2", waterLight: "#b6d4dc", waterDark: "#3b6a86",
  tram: "#3f8a5a", tramCream: "#f0e6c8", tent: ["#e8823a", "#f3ead8", "#c8432f"], hull: "#f7f5ee", blue: "#2f5a94",
};
const EMPIRE: TownhouseStyle = {
  facades: ["#efd79a", "#f0e2c0", "#e6c7a0", "#dfe0cf"], shade: "#b7a27c", window: "#5b6b7c", sill: "#fbf7ee",
  roof: "flat", roofColor: "#7d8a86", roofDark: "#66736f", door: "#6a4a3a", widths: [16, 22], heights: [20, 27], floorH: 6,
};
function cathedral(c: PixelCanvas) {
  const cx = 104;
  for (let k = 0; k < 8; k++) { c.hline(cx - 34 - k, cx + 34 + k, 69 + k, k % 2 ? P.shade : P.white); }
  c.rect(cx - 30, 48, 61, 21, P.white);
  c.rect(cx + 26, 48, 5, 21, P.shade);
  for (let x = cx - 27; x < cx + 28; x += 5) { c.rect(x, 53, 2, 5, P.window); c.rect(x, 61, 2, 5, P.window); }
  // portico with columns and pediment
  c.rect(cx - 12, 50, 25, 19, P.shade);
  for (let x = cx - 12; x <= cx + 12; x += 4) c.rect(x, 51, 2, 18, P.white);
  for (let k = 0; k < 6; k++) c.hline(cx - 14 + k * 2, cx + 14 - k * 2, 49 - k, k === 0 ? P.line : P.white);
  // corner towers and the great dome on its drum
  for (const x of [cx - 26, cx + 26]) { c.rect(x - 4, 41, 9, 8, P.white); c.rect(x - 1, 43, 3, 5, P.window); dome(c, x, 40, 5, 6, P.green, P.greenLight, P.greenDark); c.set(x, 33, P.gold); c.set(x, 32, P.gold); }
  c.rect(cx - 10, 31, 21, 13, P.white);
  for (let x = cx - 8; x <= cx + 8; x += 4) c.rect(x, 33, 2, 8, P.window);
  c.hline(cx - 11, cx + 11, 31, P.line);
  dome(c, cx, 30, 11, 13, P.green, P.greenLight, P.greenDark);
  for (const dx of [-6, 0, 6]) c.set(cx + dx, 22 + Math.abs(dx) / 3, P.gold);
  c.rect(cx - 1, 12, 3, 5, P.white); c.rect(cx, 7, 1, 5, P.gold); c.hline(cx - 1, cx + 1, 9, P.gold);
}
export const helsinkiScene: PostcardScene = {
  cityId: "helsinki", accent: "#2f5a94", windowFocus: [104, 48],
  description: "Pixel-art view of Helsinki on a clear summer morning: the white cathedral with green domes above the harbour, pastel Empire facades, orange market tents, a green tram and a white archipelago ferry.",
  draw(c) {
    sky(c, P.sky, 78); cloud(c, 8, 52, 20, P.cloud, P.cloudShade, 3); cloud(c, 126, 160, 14, P.cloud, P.cloudShade);
    cathedral(c);
    townhouses(c, 11, -3, 62, 80, EMPIRE); townhouses(c, 14, 146, W + 4, 80, EMPIRE);
    c.rect(0, 77, W, 10, P.quay); c.hline(0, W - 1, 86, P.quayDark); c.hline(0, W - 1, 77, "#d5cab6");
    // tram
    c.rect(20, 71, 34, 8, P.tram); c.rect(20, 71, 34, 4, P.tramCream); for (let x = 22; x < 52; x += 5) c.rect(x, 72, 3, 2, P.window); c.hline(22, 51, 79, "#2f3346"); c.line(36, 70, 40, 66, "#5b6b7c");
    const r = rng(5);
    for (let i = 0; i < 7; i++) { const x = 76 + i * 13, col = P.tent[Math.floor(r() * 3)]!; for (let k = 0; k < 4; k++) c.hline(x + 4 - k * 2, x + 5 + k * 2, 75 + k, col); c.rect(x - 1, 79, 1, 5, P.quayDark); c.rect(x + 10, 79, 1, 5, P.quayDark); c.hline(x, x + 9, 82, "#a4633a"); c.set(x + 3, 81, "#c8432f"); c.set(x + 6, 81, "#e2b84a"); }
    people(c, 21, 85, 4, 220, 20, ["#2f5a94", "#c8432f", "#e2b84a", "#f3ead8", "#4f7a5a"]);
    for (const x of [66, 168, 210]) lamp(c, x, 85, 10, "#3d4a55", "#f7e6a8");
    water(c, 87, P.water, P.waterLight, P.waterDark, 12);
    // ferry
    c.polygon([[140, 93], [206, 93], [200, 100], [146, 100]], P.hull); c.hline(143, 203, 97, P.blue); c.rect(152, 87, 42, 6, P.hull); for (let x = 154; x < 192; x += 4) c.rect(x, 89, 2, 2, P.window); c.rect(166, 82, 16, 5, P.hull); c.rect(176, 78, 4, 4, P.blue); c.hline(152, 193, 92, P.shade);
    birds(c, 31, 20, 26, 80, 46, 5, "#fbf7ee");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#cfe0e6"); const cx = x + 10;
    c.rect(cx - 6, y + 10, 13, h - 10, P.white); for (let i = cx - 5; i < cx + 6; i += 3) c.rect(i, y + 12, 1, h - 12, P.line);
    dome(c, cx, y + 9, 5, 6, P.green, P.greenLight, P.greenDark); c.set(cx, y + 2, P.gold); c.set(cx, y + 1, P.gold);
  },
};
