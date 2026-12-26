import { getCity, getCountry } from "@/data";
import { legDistanceKm } from "@/features/travel/graph";
import { PixelCanvas, rng, type Color } from "./pixel/canvas";
import { FONT_3x5, FONT_5x7, canPrint, drawText, measureText, normalizeForFont, type BitmapFont } from "./pixel/font";
import { lum, mix, relight } from "./light";
import type { CardLook, CardStyle } from "./styles";

/** Card is ~1.46:1 like a real 148×100 mm postcard. Units are art pixels. */
export const CARD_W = 240;
export const CARD_H = 164;
export const SCENE_X = 8;
export const SCENE_Y = 8;
export const SCENE_W = 224;
export const SCENE_H = 108;

export interface PostcardScene {
  cityId: string;
  /** Accent used for the title shadow, country label and stamp frame. */
  accent: Color;
  /** Draw the illustration into a SCENE_W × SCENE_H canvas. */
  draw(canvas: PixelCanvas): void;
  /** Small motif inside the postage stamp (art area 20 × 18). */
  drawStamp(canvas: PixelCanvas, x: number, y: number, w: number, h: number): void;
  /** Accessible description of the illustration (English; UI shows a localized one). */
  description: string;
  /** Postmark ink; use a light ink on dark (night) scenes. Defaults to navy. */
  postmarkInk?: Color;
  /** Point the boarding-pass window view centres on (scene pixels). Defaults to the centre. */
  windowFocus?: [number, number];
}

/** Everything printed on the card. Built from data, never typed by hand per city. */
export interface PostcardContent {
  title: string;
  countryLabel: string;
  cityCode: string;
  date: { year: string; month: string; day: string };
  /** Local time of arrival, "21:14". */
  time: string;
  focusMinutes: number;
  route: { fromName: string; toName: string; km: number };
}

export interface PostcardInput {
  cityId: string;
  fromId: string;
  arrivedAt: number;
  focusMinutesAtArrival: number;
  /** IANA zone used for the printed date, e.g. the user's "Asia/Seoul". */
  timeZone: string;
}

/** Postcards are printed in English like real souvenir cards; the app chrome around them is localized. */
export function buildPostcardContent(input: PostcardInput): PostcardContent {
  const city = getCity(input.cityId);
  const from = getCity(input.fromId);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: input.timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(input.arrivedAt));
  const part = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    title: city.name.en,
    countryLabel: getCountry(city.countryCode).postcardLabel,
    cityCode: city.code,
    date: { year: part("year"), month: part("month"), day: part("day") },
    time: `${part("hour")}:${part("minute")}`,
    focusMinutes: Math.round(input.focusMinutesAtArrival),
    route: { fromName: from.name.en, toName: city.name.en, km: Math.round(legDistanceKm(from.id, city.id)) },
  };
}

export const PAPER = {
  paper: "#efe3c6",
  speckle: "#e2d3b0",
  fleck: "#f6eedb",
  edge: "#d6c39b",
  ink: "#283152",
  inkSoft: "#6f6b74",
  rule: "#d3c29e",
  stampPaper: "#faf4e6",
};

const fmt = (n: number) => n.toLocaleString("en-US");

/** Pick the larger font if the text fits, otherwise the fine-print font. */
function fit(text: string, max: number, prefer: BitmapFont = FONT_5x7): BitmapFont {
  return measureText(text, prefer) <= max ? prefer : FONT_3x5;
}

type Paper = { [K in keyof typeof PAPER]: string };
const PAPERS: Record<CardStyle, Paper> = {
  classic: PAPER,
  poster: { ...PAPER, paper: "#f4ead2" },
  airmail: { ...PAPER, paper: "#f8f5ec", speckle: "#ebe5d6", fleck: "#ffffff", edge: "#d5cfbf", rule: "#c9cfdd" },
  midnight: { ...PAPER, paper: "#1b2240", speckle: "#222b4e", fleck: "#2c3661", edge: "#0f1530", ink: "#f4ead0", inkSoft: "#98a3c8", rule: "#46517f" },
};
const seedOf = (code: string) => 0x5eed ^ code.charCodeAt(0) ^ (code.charCodeAt(2) << 8);

export function composePostcard(content: PostcardContent, scene: PostcardScene, look: CardLook = {}): PixelCanvas {
  const style = look.style ?? "classic", light = look.light ?? "day", paper = PAPERS[style];
  const c = new PixelCanvas(CARD_W, CARD_H);
  const r = rng(seedOf(content.cityCode));

  // Paper with speckle and a soft edge.
  c.rect(0, 0, CARD_W, CARD_H, paper.paper);
  for (let i = 0; i < CARD_W * CARD_H * 0.02; i++) c.set(Math.floor(r() * CARD_W), Math.floor(r() * CARD_H), r() < 0.7 ? paper.speckle : paper.fleck);
  c.hline(1, CARD_W - 2, CARD_H - 1, paper.edge);
  for (let y = 1; y < CARD_H - 1; y++) c.set(CARD_W - 1, y, paper.edge);

  const drawn = new PixelCanvas(SCENE_W, SCENE_H);
  scene.draw(drawn);
  const art = relight(drawn, light, seedOf(content.cityCode));
  const dark = art !== drawn && light === "night";
  const ink = dark ? "#dfe5f7" : scene.postmarkInk ?? "#2f3a63";

  if (style === "poster") composePoster(c, art, content, scene, r, ink);
  else {
    if (style === "airmail") airmailEdge(c, paper.paper);
    c.rect(SCENE_X - 1, SCENE_Y - 1, SCENE_W + 2, SCENE_H + 2, style === "midnight" ? "#c9a75a" : paper.ink);
    c.blit(art, SCENE_X, SCENE_Y);
    drawStamp(c, content, scene, STAMP_X, STAMP_Y);
    drawPostmark(c, content, r, ink, STAMP_X - 14, STAMP_Y + 15, STAMP_X + 22);
    caption(c, content, style === "midnight" && lum(scene.accent) < 150 ? mix(scene.accent, "#ffffff", 0.5) : scene.accent, paper, style, !!look.foil);
  }
  if (look.foil) foilEdge(c);

  // rounded corners, last, so every style shares them
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [CARD_W - 1, 0], [CARD_W - 2, 0], [CARD_W - 1, 1],
    [0, CARD_H - 1], [1, CARD_H - 1], [0, CARD_H - 2], [CARD_W - 1, CARD_H - 1], [CARD_W - 2, CARD_H - 1], [CARD_W - 1, CARD_H - 2]] as const)
    c.set(x, y, null);
  return c;
}

/** Title, country, date, focus time and route under the picture. */
function caption(c: PixelCanvas, content: PostcardContent, accent: Color, paper: Paper, style: CardStyle, foil: boolean) {
  const left = SCENE_X + 2;
  const right = SCENE_X + SCENE_W - 2;
  const width = right - left;
  const rowA = SCENE_Y + SCENE_H + 5;

  // city-states (Singapore) would print their name twice; drop the country line then
  const country = normalizeForFont(content.countryLabel) === normalizeForFont(content.title) ? "" : normalizeForFont(content.countryLabel);
  const countryW = measureText(country, FONT_5x7);
  const title = normalizeForFont(content.title);
  const titleScale = measureText(title, FONT_5x7, 2) + countryW + 8 <= width ? 2 : 1;
  drawText(c, title, left, rowA, { font: FONT_5x7, scale: titleScale, color: paper.ink, shadow: { color: style === "midnight" ? mix(accent, "#1b2240", 0.45) : accent, dx: 1, dy: 1 } });
  if (country) drawText(c, country, right - countryW, rowA + 7 * titleScale - 7, { font: FONT_5x7, color: accent });

  const ruleY = rowA + 7 * 2 + 3;
  for (let x = left; x <= right; x += 2) c.set(x, ruleY, paper.rule);

  const rowB = ruleY + 3;
  const { year, month, day } = content.date;
  const arrivedLabel = "ARRIVED ", arrivedValue = `${year}.${month}.${day}`;
  const focusLabel = "TOTAL FOCUS ", focusValue = `${fmt(content.focusMinutes)} MIN`;
  const fontB = fit(`${arrivedLabel}${arrivedValue}  ${focusLabel}${focusValue}`, width);
  let x = left;
  x += drawText(c, arrivedLabel, x, rowB, { font: fontB, color: paper.inkSoft });
  drawText(c, arrivedValue, x, rowB, { font: fontB, color: paper.ink });
  x = right - measureText(focusLabel + focusValue, fontB);
  x += drawText(c, focusLabel, x, rowB, { font: fontB, color: paper.inkSoft });
  drawText(c, focusValue, x, rowB, { font: fontB, color: paper.ink });

  const rowC = rowB + fontB.height + 4;
  const route = routeLine(content);
  drawText(c, route, left, rowC, { font: FONT_3x5, color: paper.inkSoft });
  const brand = style === "airmail" ? "PAR AVION · AIRMIND" : "AIRMIND";
  const room = width - measureText(route, FONT_3x5) - 8;
  const right3 = [`${foil ? "NONSTOP · " : ""}LOCAL ${content.time} · ${brand}`, `LOCAL ${content.time} · ${brand}`, `${content.time} · AIRMIND`, "AIRMIND"].find((s) => measureText(s, FONT_3x5) <= room);
  if (right3) drawText(c, right3, right - measureText(right3, FONT_3x5), rowC, { font: FONT_3x5, color: accent });
}

function routeLine(content: PostcardContent): string {
  const route = `${content.route.fromName} → ${content.route.toName} · ${fmt(content.route.km)} KM`;
  return canPrint(route, FONT_3x5) ? route : content.cityCode;
}

/** A travel poster: the picture runs to the edges and the city's name fills a band of its own colour. */
function composePoster(c: PixelCanvas, art: PixelCanvas, content: PostcardContent, scene: PostcardScene, r: () => number, ink: Color) {
  const side = (CARD_W - SCENE_W) / 2, top = 0, h = SCENE_H;
  // the few columns past the picture mirror its edge
  c.paint((x, y) => { let sx = x - side; if (sx < 0) sx = -sx - 1; if (sx >= SCENE_W) sx = 2 * SCENE_W - sx - 1; return art.get(sx, y - top); }, 0, top, CARD_W - 1, top + h - 1);
  const band = lum(scene.accent) > 95 ? mix(scene.accent, "#141a30", 0.5) : mix(scene.accent, "#141a30", 0.25), cream = "#fbf1d9", gold = "#f0cf86";
  c.rect(0, h, CARD_W, CARD_H - h, band);
  c.rect(0, h, CARD_W, 1, cream);
  c.rect(0, h + 2, CARD_W, 1, mix(band, cream, 0.35));
  drawPostmark(c, content, r, ink, CARD_W - 46, 17, CARD_W - 9);
  const center = (text: string, y: number, font: BitmapFont, color: Color, scale = 1, shadow?: Color) =>
    drawText(c, text, Math.round((CARD_W - measureText(text, font, scale)) / 2), y, { font, scale, color, ...(shadow ? { shadow: { color: shadow, dx: scale > 1 ? 1 : 0, dy: scale > 1 ? 1 : 0 } } : {}) });
  const title = normalizeForFont(content.title), scale = measureText(title, FONT_5x7, 3) <= CARD_W - 16 ? 3 : 2;
  center(title, h + (scale === 3 ? 8 : 11), FONT_5x7, cream, scale, mix(band, "#000000", 0.45));
  const country = normalizeForFont(content.countryLabel) === title ? "" : `${normalizeForFont(content.countryLabel)} · `;
  const { year, month, day } = content.date;
  center(`${country}${year}.${month}.${day} · ${content.time}`, h + 34, FONT_5x7, gold);
  center([`${routeLine(content)} · ${fmt(content.focusMinutes)} MIN FOCUS · AIRMIND`, `${routeLine(content)} · AIRMIND`].find((s) => measureText(s, FONT_3x5) <= CARD_W - 12) ?? "AIRMIND", h + 46, FONT_3x5, mix(band, cream, 0.72));
}

/** The red and blue stripes of an air-mail envelope, around the edge. */
function airmailEdge(c: PixelCanvas, white: Color) {
  const T = 5;
  c.paint((x, y) => {
    if (x >= T && y >= T && x < CARD_W - T && y < CARD_H - T) return null;
    const k = (((x + y) % 24) + 24) % 24;
    return k < 8 ? "#c23b34" : k < 12 ? white : k < 20 ? "#2b4a8c" : white;
  });
}

/** Two pixels of gold foil with a highlight that runs across it. */
function foilEdge(c: PixelCanvas) {
  const tone = (x: number, y: number) => { const k = (x * 2 + y * 3) % 90; return k < 8 ? "#fff6cf" : k < 26 ? "#f0cf7a" : k < 60 ? "#d3a443" : "#b0832f"; };
  c.paint((x, y) => { const d = Math.min(x, y, CARD_W - 1 - x, CARD_H - 1 - y); return d < 3 ? (d === 2 ? "#8a6420" : tone(x, y)) : null; });
}

const STAMP_X = SCENE_X + SCENE_W - 32, STAMP_Y = SCENE_Y + 4;

function drawStamp(c: PixelCanvas, content: Pick<PostcardContent, "cityCode">, scene: PostcardScene, x0: number, y0: number) {
  const w = 26, h = 32;
  // perforations: every other edge pixel shows whatever lies beneath the stamp
  const holes: [number, number][] = [];
  for (let i = 0; i < w; i += 2) holes.push([x0 + i, y0], [x0 + i, y0 + h - 1]);
  for (let j = 2; j < h - 2; j += 2) holes.push([x0, y0 + j], [x0 + w - 1, y0 + j]);
  const under = holes.map(([x, y]) => c.get(x, y));
  c.rect(x0 + 1, y0 + 1, w, h, "#3b456a"); // hard shadow
  c.rect(x0, y0, w, h, PAPER.stampPaper);
  holes.forEach(([x, y], i) => c.set(x, y, under[i] ?? null));
  // frame + art
  const ax = x0 + 3, ay = y0 + 3, aw = w - 6, ah = h - 12;
  c.rect(ax - 1, ay - 1, aw + 2, ah + 2, scene.accent);
  scene.drawStamp(c, ax, ay, aw, ah);
  const code = content.cityCode;
  drawText(c, code, x0 + Math.floor((w - measureText(code, FONT_3x5)) / 2), y0 + h - 7, { font: FONT_3x5, color: PAPER.ink });
}

/** A round date stamp beside the postage stamp, its waves running across to cancel it. */
function drawPostmark(c: PixelCanvas, content: Pick<PostcardContent, "cityCode" | "date">, r: () => number, ink: Color, cx: number, cy: number, wavesTo: number) {
  const ring = (rad: number, step: number) => {
    for (let a = 0; a < 360; a += step) {
      if (r() < 0.1) continue; // worn ink
      const t = (a * Math.PI) / 180;
      c.set(Math.round(cx + Math.cos(t) * rad), Math.round(cy + Math.sin(t) * rad), ink);
    }
  };
  ring(11.5, 2.5);
  const lines = [content.cityCode, `${content.date.month}.${content.date.day}`, content.date.year];
  lines.forEach((text, i) => drawText(c, text, Math.round(cx - measureText(text, FONT_3x5) / 2), Math.round(cy - 8 + i * 6), { font: FONT_3x5, color: ink }));
  for (let k = 0; k < 4; k++)
    for (let x = cx + 13; x < wavesTo; x++) {
      const y = Math.round(cy - 6 + k * 4 + Math.sin(x / 2.2) * 1.2);
      // over the pale stamp a light (night) ink would vanish, so there it is always navy
      const under = c.get(x, y);
      if (r() > 0.12) c.set(x, y, under && lum(under) > 170 && lum(ink) > 170 ? "#2f3a63" : ink);
    }
}

/** The cancelled postage stamp on the back of a card, on a transparent ground. */
export const POSTAGE_W = 52, POSTAGE_H = 38;
export function composePostage(content: Pick<PostcardContent, "cityCode" | "date">, scene: PostcardScene): PixelCanvas {
  const c = new PixelCanvas(POSTAGE_W, POSTAGE_H);
  drawStamp(c, content, scene, 24, 2);
  drawPostmark(c, content, rng(seedOf(content.cityCode)), "#2f3a63", 12, 21, 47);
  return c;
}

/** Render the finished card as a standalone, accessible SVG string. */
export function renderPostcardSvg(content: PostcardContent, scene: PostcardScene, displayScale = 4, look: CardLook = {}): string {
  const card = composePostcard(content, scene, look);
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const title = `${content.title}, ${content.countryLabel}`;
  const desc = `${scene.description} Arrived ${content.date.year}-${content.date.month}-${content.date.day}. ` +
    `Total focus ${content.focusMinutes} minutes. ${content.route.fromName} to ${content.route.toName}, ${content.route.km} km.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" width="${CARD_W * displayScale}" height="${CARD_H * displayScale}" shape-rendering="crispEdges" role="img" aria-labelledby="pc-title pc-desc">` +
    `<title id="pc-title">${esc(title)}</title><desc id="pc-desc">${esc(desc)}</desc>` +
    card.toSvgPaths() + `</svg>`;
}
