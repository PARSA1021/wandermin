import { bayer, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, cloud, dome, ridge, rowboat, sky, spire, water, windows } from "./common";

/** Budapest: Parliament lit gold along the Danube at blue hour, the Chain Bridge and Buda's hills. */
const P = {
  sky: ["#1f2350", "#38366e", "#6b4a7c", "#b8687a", "#eea070"], cloud: "#a86a86", cloudShade: "#7a5078",
  hill: "#2f2f55", hillLight: "#45406a", gold: "#f2c25e", stone: "#d99a48", stoneDark: "#a56a34", bright: "#ffe6a0", window: "#6a3f2c",
  roof: "#7a3b3a", roofDark: "#55283a", water: "#2a2f62", waterLight: "#5a5a94", waterDark: "#1f2350", bridge: "#c99a5a", bridgeDark: "#7d5a42", bulb: "#ffeeb8",
};
function parliament(c: PixelCanvas) {
  const base = 78, cx = 84;
  c.rect(8, 58, 152, 20, P.stone); c.rect(8, 76, 152, 2, P.stoneDark); c.hline(8, 159, 58, P.bright);
  for (let x = 10; x < 158; x += 4) { c.rect(x, 61, 2, 4, P.window); c.rect(x, 68, 2, 6, P.window); c.set(x, 63, P.bright); c.set(x + 1, 71, P.bright); }
  for (let k = 0; k < 7; k++) c.hline(10 + k, 157 - k, 57 - k, k % 2 ? P.roof : P.roofDark);
  for (let x = 12; x < 158; x += 8) { c.rect(x, 52, 1, 7, P.gold); c.set(x, 51, P.bright); }
  // wings with paired towers
  for (const x of [20, 42, 126, 148]) { c.rect(x - 4, 46, 9, 32, P.stone); c.rect(x + 3, 46, 2, 32, P.stoneDark); for (let y = 49; y < 74; y += 6) c.rect(x - 1, y, 2, 4, P.window); spire(c, x, 45, 15, 4, P.roof, P.roofDark, P.bright); c.set(x - 4, 44, P.gold); c.set(x + 4, 44, P.gold); }
  // central block, drum and ribbed dome
  c.rect(cx - 17, 44, 35, base - 44, P.stone); c.rect(cx + 14, 44, 4, base - 44, P.stoneDark);
  for (let x = cx - 14; x < cx + 14; x += 5) { c.rect(x, 48, 2, 9, P.window); c.set(x, 47, P.bright); c.rect(x, 62, 2, 12, P.window); c.set(x, 61, P.bright); }
  c.rect(cx - 12, 34, 25, 11, P.gold); for (let x = cx - 10; x < cx + 12; x += 4) c.rect(x, 36, 2, 7, P.window);
  dome(c, cx, 33, 12, 15, P.roof, "#a8584a", P.roofDark); for (const dx of [-7, -3, 2, 6]) c.line(cx + dx, 33, cx + Math.round(dx / 3), 19, P.gold);
  c.rect(cx - 1, 12, 3, 6, P.gold); spire(c, cx, 12, 8, 1, P.gold, P.stoneDark, P.bright);
  for (const x of [cx - 17, cx + 17]) spire(c, x, 43, 17, 2, P.stone, P.stoneDark, P.bright);
}
function chainBridge(c: PixelCanvas) {
  const deck = 86;
  c.rect(128, deck, W - 128, 3, P.bridgeDark); c.hline(128, W, deck, P.bridge); for (let x = 130; x < W; x += 5) c.set(x, deck - 1, P.bulb);
  for (const x of [156, 214]) { c.rect(x - 6, 58, 13, H - 58, P.bridge); c.rect(x + 4, 58, 3, H - 58, P.bridgeDark); c.rect(x - 2, 70, 5, 16, "#2a2f62"); c.disc(x, 70, 2, "#2a2f62"); c.hline(x - 8, x + 8, 58, P.bulb); c.hline(x - 7, x + 7, 57, P.bridge); c.rect(x - 7, deck + 3, 15, H, P.bridgeDark); }
  for (let x = 128; x < W; x++) { const t = x < 156 ? (156 - x) / 40 : x > 208 ? 0 : 1 - Math.abs((x - 185) / 29); const y = Math.round(x < 156 ? 60 + t * 34 : 60 + (1 - ((x - 185) / 29) ** 2) * 21); if (y < deck) { c.set(x, y, P.bridge); if (x % 4 === 0) { c.set(x, y - 1, P.bulb); c.rect(x, y + 1, 1, deck - y - 1, P.bridgeDark); } } }
}
export const budapestScene: PostcardScene = {
  cityId: "budapest", accent: "#a8403a", postmarkInk: "#f4dfc0", windowFocus: [84, 50],
  description: "Pixel-art view of Budapest at blue hour: the Parliament glowing gold with its ribbed dome and spires, long reflections on the Danube, the lit Chain Bridge and a small river boat.",
  draw(c) {
    sky(c, P.sky, 76); cloud(c, 104, 158, 24, P.cloud, P.cloudShade); cloud(c, 2, 44, 32, P.cloud, P.cloudShade);
    for (const [x, y] of [[14, 8], [36, 16], [58, 6], [120, 10], [140, 5], [168, 14]] as const) c.set(x, y, "#f4dfc0");
    ridge(c, (x) => 64 - Math.sin(x / 34 + 2) * 7 - Math.sin(x / 11) * 1.5, P.hill, P.hillLight); windows(c, 8, 162, 66, 60, 12, P.gold, P.hill, 0.3, 4, 3);
    parliament(c); c.rect(0, 78, W, 3, P.stoneDark); for (let x = 2; x < W; x += 9) c.set(x, 77, P.bulb);
    water(c, 81, P.water, P.waterLight, P.waterDark, 44);
    c.paint((x, y) => { const lit = x > 8 && x < 160, core = Math.abs(x - 84) < 17 || [20, 42, 126, 148].some((t) => Math.abs(x - t) < 4); return lit && (y & 1) && bayer(x, y) < (core ? 0.6 : 0.3) * (1 - (y - 81) / 34) ? (core ? P.gold : P.stone) : null; }, 0, 82);
    chainBridge(c); rowboat(c, 40, 96, 26, "#f3ead8", P.bridge); c.rect(46, 92, 14, 4, "#f3ead8"); for (let x = 47; x < 60; x += 3) c.set(x, 94, P.gold);
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#38366e"); const cx = x + 10; c.rect(x + 1, y + 12, w - 2, h - 12, P.stone); c.rect(cx - 4, y + 9, 9, 4, P.gold);
    dome(c, cx, y + 8, 4, 5, "#a8584a", P.gold, P.roofDark); c.rect(cx, y, 1, 3, P.gold); for (const d of [3, 16]) spire(c, x + d, y + 12, 7, 1, P.gold, P.stoneDark);
    for (let i = x + 2; i < x + w - 1; i += 2) c.set(i, y + 15, P.window);
  },
};
