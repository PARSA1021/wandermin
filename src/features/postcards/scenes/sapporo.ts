import { rng, type PixelCanvas } from "../pixel/canvas";
import type { PostcardScene } from "../template";
import { W, H, lamp, people, ridge, sky, snowfall, spire, windows } from "./common";

/** Sapporo: the TV Tower over a snowy Odori Park at blue dusk, the wooden Clock Tower and winter lights. */
const P = {
  sky: ["#2f3f78", "#4f5f9a", "#8a86b4", "#cfaac0", "#f3cdb8"], mountain: "#8a94bc", snowTop: "#eef2fb", snow: "#e6ecf8", snowBlue: "#bccbe6", snowDark: "#9aaed2",
  red: "#c8402f", redDark: "#8f2c28", steel: "#dfe4ee", lit: "#ffdf8a", building: ["#5a6594", "#6a74a0", "#4f5a8a"], buildingDark: "#3f4878", wood: "#f3efe4", woodShade: "#c4c6d2", roof: "#a8342f", trunk: "#5a4648", bulbs: ["#ffd76a", "#7ad0ff", "#ff9ac0", "#9af0b0"],
};
function tvTower(c: PixelCanvas) {
  const cx = 112, base = 86;
  for (let y = 12; y < base; y++) { const t = (y - 12) / (base - 12), hw = 2 + t * t * 15; const l = Math.round(cx - hw), r = Math.round(cx + hw); c.rect(l, y, 2, 1, P.red); c.rect(r - 1, y, 2, 1, P.redDark); if (y % 6 === 0) c.hline(l, r, y, P.red); else { const k = (y % 6) / 6; c.set(Math.round(l + (r - l) * k), y, P.steel); c.set(Math.round(r - (r - l) * k), y, P.redDark); } }
  c.rect(cx, 2, 1, 11, P.steel); c.set(cx, 1, "#ff6a5a"); c.rect(cx - 6, 34, 13, 6, P.steel); c.rect(cx - 5, 36, 11, 2, P.lit); c.hline(cx - 7, cx + 7, 40, P.redDark);
  c.rect(cx - 7, 46, 15, 7, "#1b2144"); for (const [dx, m] of [[-5, "17"], [1, "30"]] as const) { void m; c.rect(cx + dx, 47, 1, 5, "#8af07a"); c.rect(cx + dx + 2, 47, 2, 5, "#8af07a"); c.set(cx + dx + 2, 49, "#1b2144"); } c.set(cx, 48, "#8af07a"); c.set(cx, 50, "#8af07a");
}
function clockTower(c: PixelCanvas) {
  c.rect(16, 66, 40, 22, P.wood); c.rect(52, 66, 4, 22, P.woodShade); for (let x = 19; x < 52; x += 6) { c.rect(x, 70, 3, 5, P.lit); c.rect(x, 79, 3, 6, P.lit); } for (let k = 0; k < 7; k++) c.hline(13 + k, 58 - k, 65 - k, k > 2 ? P.snowTop : P.roof);
  c.rect(29, 44, 14, 16, P.wood); c.rect(40, 44, 3, 16, P.woodShade); c.disc(35, 51, 4, "#fdf9ef"); c.disc(35, 51, 3, "#fdfdfd"); c.line(35, 51, 35, 48, "#2b2f45"); c.line(35, 51, 37, 52, "#2b2f45"); for (let k = 0; k < 6; k++) c.hline(27 + k, 44 - k, 43 - k, k > 1 ? P.snowTop : P.roof); c.rect(35, 33, 1, 5, P.roof);
}
export const sapporoScene: PostcardScene = {
  cityId: "sapporo", accent: "#3f5fa8", postmarkInk: "#f4efe4", windowFocus: [112, 48],
  description: "Pixel-art view of Sapporo on a snowy evening: the red TV Tower and its clock above Odori Park, the white wooden Clock Tower, snow-laden trees with coloured lights, a snowman and soft falling snow.",
  draw(c) {
    sky(c, P.sky, 72); ridge(c, (x) => 52 - Math.max(0, 16 - Math.abs(x - 66) * 0.34) - Math.max(0, 11 - Math.abs(x - 178) * 0.26) + Math.sin(x / 7) * 1.4, P.mountain, P.snowTop, P.snowTop, 0.3);
    const r = rng(33); for (let x = -2, i = 0; x < W; i++) { const w = 13 + Math.floor(r() * 9), h = 16 + Math.floor(r() * 20); if (x > 128 || x < 92) { c.rect(x, 86 - h, w, h, P.building[i % 3]!); c.rect(x + w - 2, 86 - h, 2, h, P.buildingDark); c.hline(x, x + w - 1, 85 - h, P.snowTop); windows(c, i + 3, x + 2, 89 - h, w - 5, h - 6, P.lit, P.buildingDark, 0.5, 3, 4); } x += w + 1; }
    tvTower(c); clockTower(c);
    ridge(c, (x) => 86 + Math.sin(x / 19) * 1.5, P.snow, P.snowTop, P.snowBlue, 0.12); c.polygon([[104, 87], [120, 87], [148, H], [76, H]], P.snowBlue); for (let y = 90; y < H; y += 4) c.hline(108 - (y - 87), 117 + (y - 87), y, P.snowDark);
    // snow-laden firs with lights
    for (const [x, h] of [[72, 24], [88, 17], [138, 18], [154, 27], [176, 22], [200, 30], [218, 20], [4, 26]] as const) { const b = 92 + (h % 5); c.rect(x, b, 1, 4, P.trunk); spire(c, x, b, h, Math.round(h * 0.33), "#3f6a6a", "#2f5058", "#ffe9a0"); for (let k = 2; k < h; k += 4) { const hw = Math.round(h * 0.33 * (1 - k / h)); c.hline(x - hw, x, b - k, P.snowTop); c.set(x + hw, b - k, P.snowBlue); if (hw > 1) { c.set(x - hw + 1, b - k + 1, P.bulbs[(k + x) % 4]!); c.set(x + hw - 1, b - k + 1, P.bulbs[(k + x + 1) % 4]!); } } }
    // snowman
    c.disc(182, 101, 4, "#fdfdfd"); c.disc(182, 95, 3, "#fdfdfd"); c.set(181, 94, "#2b2f45"); c.set(183, 94, "#2b2f45"); c.set(182, 95, "#e8823a"); c.hline(180, 184, 98, P.red); c.rect(181, 89, 3, 3, "#2b2f45"); c.hline(180, 184, 91, "#2b2f45"); c.line(186, 100, 189, 97, P.trunk);
    people(c, 34, 102, 82, 144, 9, ["#c8402f", "#3f5fa8", "#e2b84a", "#6a4a7a"]); people(c, 36, 97, 20, 70, 5, ["#c8402f", "#3f5fa8", "#e2b84a"]); for (const x of [98, 128]) lamp(c, x, 98, 14, "#3a3f58", P.lit); snowfall(c, 35, 120, "#ffffff");
  },
  drawStamp(c, x, y, w, h) {
    c.rect(x, y, w, h, "#4f5f9a"); const cx = x + 10, cy = y + 9; for (const [dx, dy] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) c.line(cx - dx * (dx && dy ? 5 : 7), cy - dy * (dx && dy ? 5 : 7), cx + dx * (dx && dy ? 5 : 7), cy + dy * (dx && dy ? 5 : 7), "#fdfdfd"); for (const [a, b] of [[0, -5], [0, 5], [-5, 0], [5, 0]] as const) { if (a) { c.set(cx + a, cy - 1, "#fdfdfd"); c.set(cx + a, cy + 1, "#fdfdfd"); } else { c.set(cx - 1, cy + b, "#fdfdfd"); c.set(cx + 1, cy + b, "#fdfdfd"); } }
  },
};
