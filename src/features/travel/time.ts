/**
 * How long a flight takes. "Express" squeezes the world: every kilometre costs the same, and the next city is one
 * session away. "Real" uses the scheduled time of each route, gate to gate and by direction: Seoul to Budapest is
 * two hours longer than the way back, because of the wind and the detour.
 */
import timesFile from "@/data/flight-times.json";
import { SPEED_RATES, type SpeedMode } from "@/config/travel";
import { legDistanceKm } from "./graph";
import type { Journey } from "./journey";

/** Kilometres a minute, or the timetable. */
export type Pace = number | "real";
export const paceOf = (mode?: SpeedMode): Pace => (mode === "real" ? "real" : SPEED_RATES.express);

const TIMES = timesFile.minutes as Record<string, number>;
const ESTIMATED = new Set(timesFile.estimated);

/** Scheduled minutes from gate to gate. */
export function blockMinutes(from: string, to: string): number {
  return TIMES[`${from}>${to}`] ?? Math.max(30, Math.round(54 + legDistanceKm(from, to) * 0.0725));
}
/** True when no timetable was found and the time was worked out from similar routes. */
export const isEstimated = (from: string, to: string) => !(`${from}>${to}` in TIMES) || ESTIMATED.has(`${from}>${to}`);

/** Kilometres a minute on this leg. Three decimals, rounded up: what a link can carry, and never a metre short. */
export function legRate(from: string, to: string, pace: Pace): number {
  return pace === "real" ? Math.ceil((legDistanceKm(from, to) / blockMinutes(from, to)) * 1000) / 1000 : pace;
}

/** Whole minutes for a path of cities. */
export function pathMinutes(path: readonly string[], pace: Pace): number {
  let sum = 0;
  for (let i = 1; i < path.length; i++) sum += pace === "real" ? blockMinutes(path[i - 1]!, path[i]!) : legDistanceKm(path[i - 1]!, path[i]!) / pace;
  return Math.ceil(sum - 1e-6);
}

/** What one session can fly at most: in real time a landing ends it, as it would on board. */
export const firstFlightMinutes = (path: readonly string[], pace: Pace) => pathMinutes(pace === "real" ? path.slice(0, 2) : path, pace);

/** The speed a session started now would have. */
export function currentRate(journey: Journey | null | undefined, pace: Pace): number {
  const leg = journey?.currentLeg;
  return leg ? legRate(leg.fromId, leg.toId, pace) : pace === "real" ? SPEED_RATES.real : pace;
}
