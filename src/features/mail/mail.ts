/**
 * A postcard sent as a link. Everything the sender wrote travels in the part of the address after
 * `#`, which browsers never send to a server: there is no account, upload or database. Only the city
 * is in the path, so chat apps can show that city's picture as the link preview.
 *
 * Whatever comes in through a link is untrusted: it is checked and cut to size before it is shown.
 */
import { CITIES } from "@/data";
import { isPacked, pack, unpack } from "./compact";
import { CARD_STYLES, isCardStyle, type CardStyle } from "@/features/postcards/styles";

export const MAIL_NAME_MAX = 20;
export const MAIL_TEXT_MAX = 80;
const VERSION = 1;
const MAX_HASH = 2000;
const MINUTE = 60_000;
const EARLIEST = Date.UTC(2020, 0, 1);
const LATEST = Date.UTC(2100, 0, 1);
const KNOWN = new Set(CITIES.map((c) => c.id));

export interface Mail {
  cityId: string;
  fromId: string;
  /** Epoch ms, to the minute. */
  arrivedAt: number;
  focusMinutes: number;
  /** Who it is from; may be empty. */
  name: string;
  message: string;
  /** How the card is printed; left out for the classic one, so older links keep their id. */
  style?: CardStyle;
  /** The boarding pass that came with it, when the sender put it in. */
  pass?: MailPass;
  /** Who it was written to, as the sender calls them. */
  to?: string;
}

/** What a boarding pass needs beyond the card itself: when boarded, at what speed, which flight of the trip. */
export interface MailPass { boardedAt: number; kmPerMinute: number; seq: number; crew: boolean }

/** A postcard someone sent, kept in this device's box. */
export interface ReceivedMail extends Mail { id: string; receivedAt: number }

/** One line of plain text: no control or direction-override characters, cut by character (not half an emoji). */
export function cleanLine(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const line = value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim();
  return [...line].slice(0, max).join("");
}

function toBase64Url(text: string): string {
  let bin = "";
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(code: string): string {
  const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** The first way links were written. Still read, and still what a kept card's id is made from. */
function firstCode(m: Mail): string {
  const to = cleanLine(m.to, MAIL_NAME_MAX);
  const body = [VERSION, m.fromId, Math.floor(m.arrivedAt / MINUTE), Math.max(0, Math.round(m.focusMinutes)), cleanLine(m.name, MAIL_NAME_MAX), cleanLine(m.message, MAIL_TEXT_MAX), ...(m.style && m.style !== "classic" || m.pass || to ? [CARD_STYLES.indexOf(m.style ?? "classic")] : []),
    ...(m.pass ? [[Math.floor(m.pass.boardedAt / MINUTE), m.pass.kmPerMinute, m.pass.seq, m.pass.crew ? 1 : 0]] : to ? [0] : []), ...(to ? [to] : [])];
  return toBase64Url(JSON.stringify(body));
}

function shortCode(m: Mail): string {
  return pack({
    fromId: m.fromId, minute: Math.floor(m.arrivedAt / MINUTE), focusMinutes: Math.max(0, Math.round(m.focusMinutes)), style: m.style ?? "classic",
    name: cleanLine(m.name, MAIL_NAME_MAX), message: cleanLine(m.message, MAIL_TEXT_MAX), to: cleanLine(m.to, MAIL_NAME_MAX),
    pass: m.pass && { boardedMinute: Math.floor(m.pass.boardedAt / MINUTE), kmPerMinute: m.pass.kmPerMinute, seq: m.pass.seq, crew: m.pass.crew },
  });
}

/** The address of a postcard; `lang` is the language of its preview in the chat. */
export function mailPath(m: Mail, lang: "ko" | "en" | "ja" = "ko"): string {
  const page = `/card/${m.cityId}${lang === "ko" ? "" : `/${lang}`}`, first = firstCode(m);
  // the short form is used only when it reads back exactly the same
  try { const short = shortCode(m); if (JSON.stringify(readMail(m.cityId, short)) === JSON.stringify(readMail(m.cityId, first))) return `${page}#${short}`; } catch { /* keep the first form */ }
  return `${page}#${first}`;
}

function checkPass(p: Partial<MailPass> | null | undefined, arrivedAt: number): MailPass | null {
  if (!p || typeof p !== "object") return null;
  const { boardedAt, kmPerMinute, seq } = p;
  if (typeof boardedAt !== "number" || !(boardedAt >= EARLIEST && boardedAt <= arrivedAt)) return null;
  if (typeof kmPerMinute !== "number" || !(kmPerMinute >= 1 && kmPerMinute <= 1000)) return null;
  return { boardedAt, kmPerMinute, seq: typeof seq === "number" && seq >= 1 && seq < 1000 ? Math.floor(seq) : 1, crew: p.crew === true };
}

/** Make sure a postcard from outside (a link or a backup file) is safe to show; null when it isn't one. */
export function checkMail(m: Partial<Mail> | null | undefined): Mail | null {
  if (!m || typeof m.cityId !== "string" || !KNOWN.has(m.cityId) || typeof m.fromId !== "string" || !KNOWN.has(m.fromId)) return null;
  if (typeof m.arrivedAt !== "number" || !(m.arrivedAt >= EARLIEST && m.arrivedAt < LATEST)) return null;
  if (typeof m.focusMinutes !== "number" || !(m.focusMinutes >= 0 && m.focusMinutes < 1e7)) return null;
  const pass = m.fromId === m.cityId ? null : checkPass(m.pass, m.arrivedAt);
  return {
    cityId: m.cityId, fromId: m.fromId, arrivedAt: m.arrivedAt, focusMinutes: Math.round(m.focusMinutes),
    name: cleanLine(m.name, MAIL_NAME_MAX), message: cleanLine(m.message, MAIL_TEXT_MAX),
    ...(isCardStyle(m.style) && m.style !== "classic" ? { style: m.style } : {}),
    ...(pass ? { pass } : {}),
    ...(cleanLine(m.to, MAIL_NAME_MAX) ? { to: cleanLine(m.to, MAIL_NAME_MAX) } : {}),
  };
}

export function readMail(cityId: string, hash: string): Mail | null {
  const code = hash.replace(/^#/, "");
  if (!code || code.length > MAX_HASH) return null;
  try {
    if (isPacked(code)) {
      const { minute, pass, ...p } = unpack(code);
      return checkMail({ ...p, cityId, arrivedAt: minute * MINUTE, pass: pass && { boardedAt: pass.boardedMinute * MINUTE, kmPerMinute: pass.kmPerMinute, seq: pass.seq, crew: pass.crew } });
    }
    const body: unknown = JSON.parse(fromBase64Url(code));
    if (!Array.isArray(body) || body[0] !== VERSION || typeof body[2] !== "number") return null;
    return checkMail({ cityId, fromId: body[1], arrivedAt: body[2] * MINUTE, focusMinutes: body[3], name: body[4], message: body[5], style: CARD_STYLES[body[6] as number],
      pass: Array.isArray(body[7]) ? { boardedAt: Number(body[7][0]) * MINUTE, kmPerMinute: Number(body[7][1]), seq: Number(body[7][2]), crew: body[7][3] === 1 } : undefined, to: body[8] });
  } catch {
    return null;
  }
}

/** The same postcard always gets the same id, so opening a link twice never keeps two copies. */
export const mailId = (m: Mail) => `${m.cityId}#${firstCode(m)}`;
