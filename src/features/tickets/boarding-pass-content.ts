/** What is printed on a boarding pass, worked out from the flight. No drawing code, so the UI can use it freely. */
import { getCity } from "@/data";
import { lightAt, type Light } from "@/features/postcards/styles";
import { legDistanceKm } from "@/features/travel/graph";

export type PassState = "boarding" | "in-flight" | "arrived";

export interface BoardingPassInput {
  fromId: string;
  toId: string;
  /** When the leg was boarded (start of its first session), epoch ms. */
  boardedAt: number;
  /** Focus minutes flown on this leg so far. */
  minutesFlown: number;
  /** km per focus minute in force for this leg. */
  kmPerMinute: number;
  /** Sessions completed on this leg so far. */
  sessions: number;
  /** Set once the leg is complete. */
  arrivedAt?: number;
  timeZone: string;
  /** "window" = authentic A/F window seat matching the cabin window; "crew" = cabin crew CREW pass. */
  seatPref?: "window" | "crew";
  /** The traveller's pen name; printed only when the pixel font can spell it. */
  name?: string;
  /** Which flight of this traveller's trip it is, from 1 — the pass's sequence number. */
  seq?: number;
}

export interface BoardingPassContent {
  passenger: string;
  cabin: string;
  gate: string;
  seq: string;
  /** "26 DEC" */
  day: string;
  /** Light over the destination at landing, for the window on the stub. */
  light: Light;
  state: PassState;
  toId: string;
  flight: string;
  seat: string;
  from: { code: string; name: string };
  to: { code: string; name: string };
  date: string; // MM.DD
  year: string;
  boarding: string; // HH:MM
  arrived?: string; // HH:MM
  km: number;
  focusMinutes: number; // minutes needed for the whole leg
  kmPerMinute: number;
  progress: number; // 0..1
  sessions: number;
}

export const hash = (s: string) => [...s].reduce((h, ch) => (Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0), 2166136261);

/** SURNAME/GIVEN as airlines print it. A name in a script the font lacks is left as TRAVELLER, never garbled. */
export function passengerName(name = ""): string {
  const words = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  if (!words || /[^A-Z .'-]/.test(words)) return "TRAVELLER";
  const parts = words.replace(/[.']/g, "").split(/\s+/).filter(Boolean);
  if (!parts.length) return "TRAVELLER";
  return (parts.length === 1 ? parts[0]! : `${parts.at(-1)}/${parts.slice(0, -1).join(" ")}`).slice(0, 20);
}

function clock(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms));
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return { date: `${p("month")}.${p("day")}`, year: p("year"), time: `${p("hour")}:${p("minute")}` };
}

/** A route keeps its flight number, whenever it is shown. */
export const flightNumber = (fromId: string, toId: string) => `AM ${100 + (hash(getCity(fromId).code + getCity(toId).code) % 900)}`;

export function buildBoardingPass(input: BoardingPassInput): BoardingPassContent {
  const from = getCity(input.fromId), to = getCity(input.toId);
  const km = legDistanceKm(from.id, to.id);
  const focusMinutes = km / input.kmPerMinute;
  const progress = Math.min(1, (input.minutesFlown * input.kmPerMinute) / km);
  const state: PassState = input.arrivedAt !== undefined ? "arrived" : input.sessions > 0 || input.minutesFlown > 0 ? "in-flight" : "boarding";
  // the seat belongs to the flight, so it never changes between the live, preview and stored pass
  const h = hash(`seat|${from.code}|${to.code}`);
  const seat = input.seatPref === "crew" ? "CREW" : `${1 + (h % 38)}${"AF"[(h >>> 8) % 2]}`;
  // like a real pass: boarding in the departure city's local time, arrival in the destination's
  // crew work in UTC ("Zulu"): a CREW pass shows both times in Z, as on a crew roster
  const zulu = input.seatPref === "crew";
  const b = clock(input.boardedAt, zulu ? "UTC" : from.tz ?? input.timeZone);
  const crew = input.seatPref === "crew", month = "JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC".slice(Number(b.date.slice(0, 2)) * 3 - 3).slice(0, 3);
  return {
    state,
    passenger: passengerName(input.name),
    cabin: crew ? "CABIN CREW" : input.kmPerMinute <= 20 ? "JETLINER" : "EXPRESS",
    gate: `${"ABCD"[(h >>> 12) % 4]}${1 + ((h >>> 16) % 28)}`,
    seq: String(input.seq ?? 1).padStart(3, "0"),
    day: `${b.date.slice(3)} ${month}`,
    light: input.arrivedAt !== undefined ? lightAt(input.arrivedAt, to.tz ?? input.timeZone) : "day",
    toId: to.id,
    flight: flightNumber(from.id, to.id),
    seat,
    from: { code: from.code, name: from.name.en },
    to: { code: to.code, name: to.name.en },
    date: b.date,
    year: b.year,
    boarding: zulu ? `${b.time}Z` : b.time,
    arrived: input.arrivedAt !== undefined ? `${clock(input.arrivedAt, zulu ? "UTC" : to.tz ?? input.timeZone).time}${zulu ? "Z" : ""}` : undefined,
    km: Math.round(km),
    focusMinutes: Math.ceil(focusMinutes),
    kmPerMinute: input.kmPerMinute,
    progress: state === "arrived" ? 1 : progress,
    sessions: input.sessions,
  };
}
