/**
 * The written part of a postcard link, packed small. Letters and digits only, so chat apps never cut the
 * address short or read part of it as formatting. Hangul takes 11 or 16 bits a syllable instead of the
 * 32 it costs as base64, and a checksum tells a link that lost its end from a real one.
 */
import { CITIES } from "@/data";
import { CARD_STYLES, type CardStyle } from "@/features/postcards/styles";

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const EPOCH = Date.UTC(2020, 0, 1) / 60_000;
const MARK = "2"; // older links start with "W"

const hash = (text: string) => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return h; };
/** Taken from the city's name, not its place in the list, so adding cities never changes old links. */
export const cityCode = (id: string) => hash(id) & 0xffff;

export interface Packed { fromId: string; minute: number; focusMinutes: number; name: string; message: string; to: string; style: CardStyle; pass?: { boardedMinute: number; kmPerMinute: number; seq: number; crew: boolean } }

class Writer {
  bits = "";
  num(n: number, size: number) { this.bits += n.toString(2).padStart(size, "0"); }
  /** Any whole number: seven bits at a time. */
  int(n: number) { if (!Number.isSafeInteger(n) || n < 0) throw new Error("number"); do { const rest = Math.floor(n / 128); this.num((rest ? 128 : 0) + (n % 128), 8); n = rest; } while (n); }
  text(s: string) {
    const chars = [...s];
    this.num(chars.length, 7);
    for (const c of chars) {
      const p = c.codePointAt(0)!, h = p - 0xac00;
      if (h >= 0 && h < 11172) { const end = h % 28, head = Math.floor(h / 28); if (end) { this.bits += "11"; this.num(head * 27 + end - 1, 14); } else { this.bits += "10"; this.num(head, 9); } }
      else if (p === 32) this.bits += "00";
      else if (p < 128) { this.bits += "010"; this.num(p, 7); }
      else if (p >= 0x3040 && p < 0x3140) { this.bits += "0110"; this.num(p - 0x3040, 8); }
      else if (p < 0x10000) { this.bits += "01110"; this.num(p, 16); }
      else { this.bits += "01111"; this.num(p, 21); }
    }
  }
}

class Reader {
  at = 0;
  constructor(private bits: string) {}
  num(size: number) { if (this.at + size > this.bits.length) throw new Error("short"); const n = parseInt(this.bits.slice(this.at, this.at + size), 2); this.at += size; return n; }
  int() { let n = 0, scale = 1; for (;;) { const b = this.num(8); n += (b & 127) * scale; if (b < 128) return n; scale *= 128; if (scale > 2 ** 42) throw new Error("long"); } }
  text() {
    let s = "";
    for (let left = this.num(7); left > 0; left--) {
      if (this.num(1)) { const v = this.num(1) ? this.num(14) : -1; s += String.fromCharCode(0xac00 + (v < 0 ? this.num(9) * 28 : Math.floor(v / 27) * 28 + (v % 27) + 1)); }
      else if (!this.num(1)) s += " ";
      else if (!this.num(1)) s += String.fromCharCode(this.num(7));
      else if (!this.num(1)) s += String.fromCharCode(0x3040 + this.num(8));
      else s += String.fromCodePoint(this.num(1) ? this.num(21) : this.num(16));
    }
    return s;
  }
  get done() { return this.at === this.bits.length; }
}

export function pack(m: Packed): string {
  const w = new Writer();
  w.num(cityCode(m.fromId), 16); w.int(m.minute - EPOCH); w.int(m.focusMinutes); w.num(CARD_STYLES.indexOf(m.style), 4);
  w.text(m.name); w.text(m.message); w.text(m.to);
  w.num(m.pass ? 1 : 0, 1);
  if (m.pass) { w.int(m.minute - m.pass.boardedMinute); w.int(Math.round(m.pass.kmPerMinute * 1000)); w.int(m.pass.seq); w.num(m.pass.crew ? 1 : 0, 1); }
  return MARK + seal(w.bits);
}

function seal(bits: string): string {
  let n = BigInt(`0b1${(hash(bits) & 0xfff).toString(2).padStart(12, "0")}${bits}`), out = "";
  const base = BigInt(62), zero = BigInt(0);
  while (n > zero) { out = DIGITS[Number(n % base)] + out; n /= base; }
  return out;
}

export const isPacked = (code: string) => code.startsWith(MARK);

/** Throws when the link is damaged. */
function unseal(code: string): Reader {
  let n = BigInt(0);
  const base = BigInt(62);
  for (const c of code) { const d = DIGITS.indexOf(c); if (d < 0) throw new Error("letter"); n = n * base + BigInt(d); }
  const all = n.toString(2), bits = all.slice(13);
  if (all.length < 14 || parseInt(all.slice(1, 13), 2) !== (hash(bits) & 0xfff)) throw new Error("damaged");
  return new Reader(bits);
}
const cityOf = (code: number) => CITIES.find((c) => cityCode(c.id) === code)?.id ?? "";

export function unpack(code: string): Packed {
  const r = unseal(code.slice(1)), from = r.num(16), fromId = cityOf(from);
  const minute = r.int() + EPOCH, focusMinutes = r.int(), style = CARD_STYLES[r.num(4)] ?? "classic", name = r.text(), message = r.text(), to = r.text();
  const pass = r.num(1) ? { boardedMinute: minute - r.int(), kmPerMinute: r.int() / 1000, seq: r.int(), crew: r.num(1) === 1 } : undefined;
  if (!r.done) throw new Error("extra");
  return { fromId, minute, focusMinutes, name, message, to, style, pass };
}

/** A flight taken together: where from, when it leaves (epoch seconds), how long it is, and who asks. */
export interface PackedFlight { fromId: string; departs: number; seconds: number; name: string }
export function packFlight(f: PackedFlight): string {
  const w = new Writer();
  w.num(cityCode(f.fromId), 16); w.int(f.departs - EPOCH * 60); w.int(f.seconds); w.text(f.name);
  return `3${seal(w.bits)}`;
}
export function unpackFlight(code: string): PackedFlight {
  if (!code.startsWith("3")) throw new Error("kind");
  const r = unseal(code.slice(1)), f = { fromId: cityOf(r.num(16)), departs: r.int() + EPOCH * 60, seconds: r.int(), name: r.text() };
  if (!r.done) throw new Error("extra");
  return f;
}
