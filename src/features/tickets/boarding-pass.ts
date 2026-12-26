/**
 * Boarding pass: one ticket per flight leg, used twice.
 *  - "boarding": issued when the leg starts (first focus session on it)
 *  - "in-flight": the route bar fills as sessions complete
 *  - "arrived": an ARRIVED stamp lands and the stub tears off along the perforation
 * Laid out like an airline's printed pass — passenger, cabin, gate, sequence number, stacked barcode and a stub
 * that repeats what the crew needs — for the fictional AIRMIND AIR. Rendered with the same pixel engine and bitmap fonts as the postcards.
 */
import { getScene } from "@/features/postcards/scenes";
import { SCENE_H, SCENE_W } from "@/features/postcards/template";
import { PixelCanvas, rng, type Color } from "@/features/postcards/pixel/canvas";
import { mix, relight } from "@/features/postcards/light";
import { hash, type BoardingPassContent } from "./boarding-pass-content";
import { FONT_3x5, FONT_5x7, drawText, measureText } from "@/features/postcards/pixel/font";

export * from "./boarding-pass-content";

/* ------------------------------------------------------------------ */

export const PASS_W = 280;
export const PASS_H = 112;
const STUB_X = 208; // the perforation runs down x = STUB_X - 1
const STUB_W = 72;
const HEAD = 15;

const C = {
  paper: "#f8f2e2", paperShade: "#ece2ca", tint: "#eadfc6", edge: "#cdbd96",
  ink: "#283152", inkSoft: "#6f6b74", rule: "#d3c29e",
  frame: "#c9ccd4", frameDark: "#9aa0ae", glass: "#e9eef2",
  stamp: "#c0392b",
};

const fmt = (n: number) => n.toLocaleString("en-US");

const PLANE = ["...#.....", "...##....", "#..###...", "#########", "#..###...", "...##....", "...#....."];
function planeSprite(c: PixelCanvas, x: number, y: number, color: Color, scale = 1) {
  PLANE.forEach((row, j) => [...row].forEach((bit, i) => { if (bit === "#") c.rect(x + i * scale, y + j * scale, scale, scale, color); }));
}

const small = (c: PixelCanvas, text: string, x: number, y: number, color: Color = C.inkSoft) => drawText(c, text, x, y, { font: FONT_3x5, color });
const bold = (c: PixelCanvas, text: string, x: number, y: number, color: Color = C.ink) => drawText(c, text, x, y, { font: FONT_5x7, color });
const w3 = (t: string) => measureText(t, FONT_3x5), w5 = (t: string) => measureText(t, FONT_5x7);
function field(c: PixelCanvas, x: number, y: number, title: string, value: string) { small(c, title, x, y); bold(c, value, x, y + 7); }
function pill(c: PixelCanvas, x: number, y: number, text: string) { c.rect(x, y - 1, w5(text) + 6, 9, C.ink); bold(c, text, x + 3, y, C.paper); }

/** One coupon: stock with a fine wave tint, like the security print on ticket paper, under an airline-coloured head. */
function coupon(c: PixelCanvas, accent: Color, seed: number) {
  const w = c.width, h = c.height;
  c.rect(0, 0, w, h, C.paper);
  for (let k = -2; k < 14; k++) for (let x = 0; x < w; x++) c.set(x, HEAD + 6 + k * 8 + Math.sin((x + seed) / 11 + k * 0.7) * 3, C.tint);
  c.rect(0, 0, w, HEAD, accent);
  c.hline(0, w - 1, HEAD, mix(accent, "#000000", 0.35));
  c.hline(0, w - 1, h - 1, C.edge);
}

/** The destination through an aircraft window, in the light you landed in. */
function windowView(c: PixelCanvas, p: BoardingPassContent, x: number, y: number, w: number, h: number) {
  const scene = getScene(p.toId);
  c.rect(x - 2, y - 2, w + 4, h + 4, C.frameDark);
  c.rect(x - 1, y - 1, w + 2, h + 2, C.frame);
  if (scene) {
    const drawn = new PixelCanvas(SCENE_W, SCENE_H);
    scene.draw(drawn);
    const art = relight(drawn, p.light, hash(p.to.code));
    const [fx, fy] = scene.windowFocus ?? [SCENE_W / 2, SCENE_H / 2];
    const sx = Math.max(0, Math.min(SCENE_W - w * 2, Math.round(fx - w)));
    const sy = Math.max(0, Math.min(SCENE_H - h * 2, Math.round(fy - h)));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, art.get(sx + i * 2, sy + j * 2));
  } else c.rect(x, y, w, h, C.glass);
  for (const [cx, cy] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]] as const) {
    c.set(cx, cy, C.frame);
    c.set(cx + (cx === x ? 1 : -1), cy, C.frame);
    c.set(cx, cy + (cy === y ? 1 : -1), C.frame);
  }
  for (let k = 0; k < 5; k++) c.set(x + 2 + k, y + 2 + k, C.glass);
}

/**
 * The wide stacked barcode printed passes carry (PDF417's look: its real start and stop bars around rows of
 * 17-module symbols). It is decoration: the symbols are drawn from the flight and hold no data.
 */
function stackedBarcode(c: PixelCanvas, x0: number, y0: number, symbols: number, rows: number, rowH: number, seed: string): number {
  const bars = (x: number, y: number, widths: readonly number[]) => { widths.forEach((w, i) => { if (i % 2 === 0) c.rect(x, y, w, rowH, C.ink); x += w; }); return x; };
  const r = rng(hash(seed));
  let end = x0;
  for (let row = 0; row < rows; row++) {
    const y = y0 + row * rowH;
    let x = bars(x0, y, [8, 1, 1, 1, 1, 1, 1, 3]);
    for (let k = 0; k < symbols; k++) {
      // four bars and four spaces, 1–6 modules each, 17 in all
      const widths = [1, 1, 1, 1, 1, 1, 1, 1];
      for (let left = 9; left > 0;) { const i = Math.floor(r() * 8); if (widths[i]! < 6) { widths[i]!++; left--; } }
      x = bars(x, y, widths);
    }
    end = bars(x, y, [7, 1, 1, 3, 1, 1, 1, 2, 1]);
  }
  return end;
}

function arrivedStamp(c: PixelCanvas, cx: number, cy: number, p: BoardingPassContent) {
  const r = rng(91);
  // the stamp's pressed area hides the route underneath
  c.disc(cx, cy, 17, C.paper);
  for (const rad of [18.5, 17]) for (let a = 0; a < 360; a += 2) {
    if (r() < 0.1) continue;
    const t = (a * Math.PI) / 180;
    c.set(Math.round(cx + Math.cos(t) * rad), Math.round(cy + Math.sin(t) * rad), C.stamp);
  }
  ["ARRIVED", p.to.code, p.arrived ?? ""].forEach((text, i) => small(c, text, Math.round(cx - w3(text) / 2), cy - 8 + i * 6, C.stamp));
}

function mainCoupon(p: BoardingPassContent, accent: Color): PixelCanvas {
  const c = new PixelCanvas(STUB_X, PASS_H), L = 10, R = STUB_X - 10, torn = p.state === "arrived";
  coupon(c, accent, 0);
  planeSprite(c, L, 4, C.paper);
  bold(c, "AIRMIND AIR", L + 13, 4, C.paper);
  const tag = torn ? "BOARDING PASS" : p.state === "boarding" ? "BOARDING PASS · NOW BOARDING" : p.progress >= 1 ? "LANDING" : `IN FLIGHT ${Math.round(p.progress * 100)}%`;
  small(c, tag, R - w3(tag), 5, C.paper);

  field(c, L, 20, "NAME OF PASSENGER", p.passenger);
  small(c, "CABIN", R - w5(p.cabin), 20); bold(c, p.cabin, R - w5(p.cabin), 27);

  // route: big codes, dashed arc, plane placed by progress
  const big = (text: string, x: number) => drawText(c, text, x, 40, { font: FONT_5x7, scale: 3, color: C.ink });
  const toX = R - measureText(p.to.code, FONT_5x7, 3);
  big(p.from.code, L); big(p.to.code, toX);
  const rx0 = L + measureText(p.from.code, FONT_5x7, 3) + 7, rx1 = toX - 8, ry = 52, mid = Math.round((rx0 + rx1) / 2);
  const arc = (t: number) => ry - Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 7;
  for (let x = rx0; x <= rx1; x++) {
    const t = (x - rx0) / (rx1 - rx0), flown = t <= p.progress;
    if (flown || x % 3 === 0) { c.set(x, arc(t), flown ? accent : C.inkSoft); if (flown) c.set(x, arc(t) + 1, accent); }
  }
  if (torn) arrivedStamp(c, mid, 51, p);
  else planeSprite(c, Math.min(rx1 - 8, Math.max(rx0, Math.round(rx0 + (rx1 - rx0) * p.progress) - 4)), Math.round(arc(p.progress)) - 3, C.ink);
  small(c, p.from.name, L, 63); small(c, p.to.name, R - w3(p.to.name), 63);

  // the line a passenger reads at the gate
  for (let x = L; x <= R; x += 2) c.set(x, 71, C.rule);
  field(c, L, 74, "FLIGHT", p.flight);
  field(c, 52, 74, "DATE", p.day);
  field(c, 94, 74, "GATE", p.gate);
  field(c, 122, 74, "BOARDING", p.boarding);
  small(c, "SEAT", 164, 74); pill(c, 164, 81, p.seat);

  const end = stackedBarcode(c, L, 93, 4, 7, 2, `${p.flight}${p.seat}${p.date}`) + 6;
  small(c, `SEQ ${p.seq}`, end, 94, C.ink);
  small(c, `${fmt(p.km)} KM · ${p.focusMinutes} MIN`, end, 102);
  return c;
}

function stubCoupon(p: BoardingPassContent, accent: Color): PixelCanvas {
  // torn off, it gives up a few pixels so the gap fits on the same card
  const torn = p.state === "arrived", W = torn ? STUB_W - 5 : STUB_W;
  const c = new PixelCanvas(W, torn ? PASS_H - 2 : PASS_H), L = 7, R = W - 7;
  coupon(c, accent, 40);
  small(c, p.flight, L, 5, C.paper); small(c, p.day, R - w3(p.day), 5, C.paper);
  windowView(c, p, Math.round(W / 2) - 18, 21, 36, 30);
  const name = w3(p.passenger) <= R - L ? p.passenger : p.passenger.split("/")[0]!.slice(0, 14);
  small(c, name, Math.round((W - w3(name)) / 2), 57);
  const route = `${p.from.code} → ${p.to.code}`, font = measureText(route, FONT_5x7) <= R - L ? FONT_5x7 : FONT_3x5;
  drawText(c, route, Math.round((W - measureText(route, font)) / 2), 65, { font, color: C.ink });
  for (let x = L; x <= R; x += 2) c.set(x, 75, C.rule);
  small(c, "SEAT", L, 78); pill(c, L, 85, p.seat);
  small(c, "SEQ", R - w5(p.seq), 78); bold(c, p.seq, R - w5(p.seq), 85);
  const foot = p.state === "arrived" ? `ARRIVED ${p.arrived ?? ""}`.trim() : "NOT FOR TRAVEL";
  small(c, foot, Math.round((W - w3(foot)) / 2), 100, p.state === "arrived" ? C.stamp : C.inkSoft);
  return c;
}

export function composeBoardingPass(p: BoardingPassContent, accent: Color): PixelCanvas {
  const c = new PixelCanvas(PASS_W, PASS_H), torn = p.state === "arrived", r = rng(17);
  const main = mainCoupon(p, accent), stub = stubCoupon(p, accent);
  // rounded outer corners, and a half-round punch where the coupons meet
  const corner = (k: PixelCanvas, x: number, dir: number) => { for (const y of [0, k.height - 1]) { const d = y ? -1 : 1; for (const [i, j] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]] as const) k.set(x + i * dir, y + j * d, null); } };
  corner(main, 0, 1); corner(stub, stub.width - 1, -1);
  for (const y of [0, PASS_H - 1]) { main.disc(STUB_X, y, 3, null); stub.disc(-1, y ? stub.height - 1 : 0, 3, null); }
  if (torn) for (let y = 0; y < PASS_H; y++) {
    for (let k = Math.floor(r() * 3); k > 0; k--) main.set(STUB_X - k, y, null);
    for (let k = Math.floor(r() * 3); k > 0; k--) stub.set(k - 1, y, null);
  }
  c.blit(main, 0, 0);
  if (torn) {
    // the stub has come away: a gap, and it hangs a little lower
    const gap = new PixelCanvas(PASS_W, PASS_H);
    gap.blit(stub, STUB_X + 5, 2);
    c.blit(gap, 0, 0);
  } else {
    c.blit(stub, STUB_X, 0);
    for (let y = 5; y < PASS_H - 5; y++) if (y % 4 < 2) c.set(STUB_X - 1, y, y < HEAD ? C.paper : C.edge);
  }
  return c;
}

/** Accent for a pass: the destination scene's accent colour. */
export const passAccent = (toId: string): Color => getScene(toId)?.accent ?? "#283152";

export function renderBoardingPassSvg(p: BoardingPassContent, accent: Color, displayScale = 4): string {
  const pass = composeBoardingPass(p, accent);
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const title = `Boarding pass ${p.flight}, ${p.from.name} to ${p.to.name}`;
  const desc = p.state === "arrived"
    ? `Arrived ${p.year}.${p.date} at ${p.arrived}. ${p.km} km over ${p.sessions} focus sessions.`
    : `Boarding ${p.year}.${p.date} at ${p.boarding}, seat ${p.seat}. ${p.km} km, about ${p.focusMinutes} focus minutes. ${Math.round(p.progress * 100)}% flown.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PASS_W} ${PASS_H}" width="${PASS_W * displayScale}" height="${PASS_H * displayScale}" shape-rendering="crispEdges" role="img" aria-labelledby="bp-title bp-desc">` +
    `<title id="bp-title">${esc(title)}</title><desc id="bp-desc">${esc(desc)}</desc>` + pass.toSvgPaths() + `</svg>`;
}
