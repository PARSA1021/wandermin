/**
 * App icons, drawn with the postcard pixel engine: a postcard with its airmail border and stamp,
 * and a red pen just finishing the last line — focus, and the postcard gets written.
 * Everything that matters stays inside the maskable safe zone (the centre 80 %).
 */
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PixelCanvas, type Color } from "@/features/postcards/pixel/canvas";

const NAVY = "#283152", NAVY_DEEP = "#1d2440", CREAM = "#fbf3df", CREAM_SHADE = "#e2d3ae";
const RED = "#c8322a", RED_DARK = "#8f241e", INK = "#4b5688", SUN = "#ffd98a", WOOD = "#f0c89a";
const SKY = ["#4b4f8e", "#7a5a96", "#c46f88", "#f0a072"];

function card(c: PixelCanvas, x: number, y: number, w: number, h: number, band: number) {
  c.rect(x + 1, y + 1, w, h, NAVY_DEEP);
  const stripe: Color[] = [RED, CREAM, NAVY, CREAM];
  c.paint((a, b) => {
    const edge = a < x + band || a >= x + w - band || b < y + band || b >= y + h - band;
    return edge ? stripe[Math.floor((((a + b) % (band * 8)) + band * 8) % (band * 8) / (band * 2))]! : CREAM;
  }, x, y, x + w - 1, y + h - 1);
}

/** The pen, tip at (x, y), leaning up to the right. */
function pen(c: PixelCanvas, x: number, y: number, len: number) {
  c.set(x, y, NAVY_DEEP);
  for (let k = 1; k < len; k++) {
    const col = k < 4 ? WOOD : k > len - 3 ? SUN : RED;
    c.set(x + k, y - k, col); c.set(x + k + 1, y - k, k < 4 ? WOOD : k > len - 3 ? SUN : RED_DARK); if (k > 2) c.set(x + k, y - k - 1, col);
  }
}

function draw(background: boolean): PixelCanvas {
  const c = new PixelCanvas(64, 64);
  if (background) c.rect(0, 0, 64, 64, NAVY);
  card(c, 11, 17, 42, 30, 2);
  c.hline(13, 50, 44, CREAM_SHADE);
  // stamp: a dusk sky with a low sun
  c.rect(38, 21, 11, 13, "#ffffff"); for (let k = 0; k < 13; k += 2) { c.set(38, 21 + k, CREAM); c.set(48, 21 + k, CREAM); }
  SKY.forEach((s, i) => c.rect(40, 23 + i * 2, 7, i === 3 ? 3 : 2, s)); c.rect(43, 28, 3, 2, SUN); c.hline(40, 46, 31, NAVY);
  // the message
  c.rect(15, 23, 19, 2, INK); c.rect(15, 28, 16, 2, INK); c.rect(15, 33, 16, 2, INK); c.rect(15, 38, 9, 2, RED);
  pen(c, 25, 39, 11);
  return c;
}

/** Drawn natively at 32 px so it stays readable in a browser tab. */
function drawSmall(): PixelCanvas {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, NAVY); card(c, 3, 7, 26, 18, 1);
  c.rect(20, 10, 6, 7, RED); c.rect(21, 11, 4, 3, "#c46f88"); c.rect(21, 13, 4, 2, SUN);
  c.rect(6, 11, 9, 2, INK); c.rect(6, 15, 11, 2, INK); c.rect(6, 19, 7, 2, RED);
  for (let k = 0; k < 5; k++) { c.set(14 + k, 20 - k, k < 2 ? NAVY_DEEP : RED); c.set(15 + k, 20 - k, RED_DARK); }
  return c;
}

const svgOf = (c: PixelCanvas) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.width} ${c.height}" shape-rendering="crispEdges">${c.toSvgPaths()}</svg>`;
const png = (svg: string, w: number, out: string, h = w) => execFileSync("rsvg-convert", ["-w", String(w), "-h", String(h), "-o", out, svg]);
mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon.svg", svgOf(draw(true)));
for (const size of [180, 192, 512]) png("public/icons/icon.svg", size, `public/icons/icon-${size}.png`);
writeFileSync("public/icons/icon-32.svg", svgOf(drawSmall()));
png("public/icons/icon-32.svg", 32, "public/icons/icon-32.png");
copyFileSync("public/icons/icon-180.png", "src/app/apple-icon.png");
copyFileSync("public/icons/icon-32.png", "src/app/icon.png");

// Android launcher icons and launch screens
const RES = "android/app/src/main/res", body = draw(true).toSvgPaths(), fg = draw(false).toSvgPaths();
const tmp = (svg: string) => { writeFileSync("/tmp/icon-android.svg", svg); return "/tmp/icon-android.svg"; };
const clipped = (r: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><clipPath id="c"><rect width="64" height="64" rx="${r}"/></clipPath><g clip-path="url(#c)" shape-rendering="crispEdges">${body}</g></svg>`;
for (const [d, s] of [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]] as const) {
  png(tmp(clipped(13)), s, `${RES}/mipmap-${d}/ic_launcher.png`);
  png(tmp(clipped(32)), s, `${RES}/mipmap-${d}/ic_launcher_round.png`);
  // adaptive icons only guarantee the centre 66 of 108 units
  png(tmp(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 84 84" shape-rendering="crispEdges">${fg}</svg>`), s * 2.25, `${RES}/mipmap-${d}/ic_launcher_foreground.png`);
}
const launch = (w: number, h: number, out: string) => {
  const s = Math.round(Math.min(w, h) * 0.3);
  png(tmp(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#f4ecd8"/><clipPath id="c"><rect x="${(w - s) / 2}" y="${(h - s) / 2}" width="${s}" height="${s}" rx="${s * 0.22}"/></clipPath><g clip-path="url(#c)"><svg x="${(w - s) / 2}" y="${(h - s) / 2}" width="${s}" height="${s}" viewBox="0 0 64 64" shape-rendering="crispEdges">${body}</svg></g></svg>`), w, out, h);
};
for (const [d, a, b] of [["mdpi", 480, 320], ["hdpi", 800, 480], ["xhdpi", 1280, 720], ["xxhdpi", 1600, 960], ["xxxhdpi", 1920, 1280]] as const) { launch(a, b, `${RES}/drawable-land-${d}/splash.png`); launch(b, a, `${RES}/drawable-port-${d}/splash.png`); }
launch(480, 320, `${RES}/drawable/splash.png`);
console.log("icons written");
