/**
 * The data page of the AIRMIND travel passport — a keepsake, not a travel document. Its machine-readable
 * lines follow the ICAO 9303 TD3 layout (two lines of 44, 7-3-1 check digits) so they look the part, but
 * the issuer code is the fictional "AMD", the "nationality" is AIRMIND and nothing on it is a real identity.
 */
export const ISSUER = "AMD";
const VAL = (ch: string) => (ch === "<" ? 0 : /\d/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 55);

/** ICAO 9303 check digit: weights 7, 3, 1 repeating, sum mod 10. */
export function checkDigit(s: string): string {
  return String([...s].reduce((sum, ch, i) => sum + VAL(ch) * [7, 3, 1][i % 3]!, 0) % 10);
}

/** Pen names may be in any script; the machine lines only take A–Z, so anything else becomes TRAVELLER. */
export function mrzName(penName: string): string {
  const ascii = penName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z ]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (!ascii.length) return "AIRMIND<<TRAVELLER";
  if (ascii.length === 1) return `${ascii[0]}<<TRAVELLER`;
  return `${ascii.at(-1)}<<${ascii.slice(0, -1).join("<")}`;
}

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

/** A stable "passport number" for this traveller: AM + 7 digits, from when and where they first flew. */
export function passportNumber(seed: string): string {
  return `AM${String(hash(seed) % 10_000_000).padStart(7, "0")}`;
}

const yymmdd = (iso: string) => iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);

/** The two 44-character lines. `issued` and `expires` are YYYY-MM-DD; `crew` makes it a type "PC" crew passport. */
export function mrzLines(opts: { penName: string; number: string; issued: string; expires: string; crew?: boolean }): [string, string] {
  const type = opts.crew ? "PC" : "P<";
  const l1 = `${type}${ISSUER}${mrzName(opts.penName)}`.padEnd(44, "<").slice(0, 44);
  const num = opts.number.padEnd(9, "<").slice(0, 9);
  const birth = "<<<<<<"; // no birth date: this passport belongs to a traveller, not a person on record
  const exp = yymmdd(opts.expires);
  const personal = "<".repeat(14);
  const body = `${num}${checkDigit(num)}${ISSUER}${birth}<<${exp}${checkDigit(exp)}${personal}${checkDigit(personal)}`;
  const composite = checkDigit(`${num}${checkDigit(num)}${birth}<${exp}${checkDigit(exp)}${personal}${checkDigit(personal)}`);
  const l2 = `${body}${composite}`.padEnd(44, "<").slice(0, 44);
  return [l1, l2];
}
