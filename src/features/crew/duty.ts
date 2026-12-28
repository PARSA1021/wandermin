/**
 * A flight the way a cabin crew works it: the phases it goes through, and a duty roster of the sectors ahead.
 * Pure functions, so the timer, the home page and the tests all agree.
 */
import { legRate, type Pace } from "@/features/travel/time";
import { legDistanceKm } from "@/features/travel/graph";
import type { Journey, TravelPlan } from "@/features/travel/journey";
import { flightNumber } from "@/features/tickets/boarding-pass-content";

export const PHASES = ["takeoff", "climb", "cruise", "descent", "landing"] as const;
export type Phase = (typeof PHASES)[number];

const MIN = 60_000;
/** When each phase begins, ms from the start. Short flights shrink every phase; long ones keep real-feeling lengths. */
export function phaseStarts(plannedMs: number): Record<Phase, number> {
  const takeoff = Math.min(2 * MIN, plannedMs * 0.08), climb = takeoff + Math.min(4 * MIN, plannedMs * 0.12);
  // top of descent: ten minutes out, on any flight long enough to have a cruise (15 minutes or more)
  const descent = plannedMs - (plannedMs >= 15 * MIN ? 10 * MIN : plannedMs * 0.35);
  return { takeoff: 0, climb: takeoff, cruise: Math.min(climb, descent), descent, landing: plannedMs - Math.min(2 * MIN, plannedMs * 0.12) };
}
export function phaseAt(elapsedMs: number, plannedMs: number): Phase {
  const s = phaseStarts(plannedMs);
  return [...PHASES].reverse().find((p) => elapsedMs >= s[p]) ?? "takeoff";
}
/** The seat-belt sign is only off in the cruise. */
export const seatbeltOn = (p: Phase) => p !== "cruise";

export interface RosterSector { flight: string; fromId: string; toId: string; std: number; sta: number; blockMin: number }

/** Sectors still to fly if you left now, back to back; the one in progress counts only what is left of it. */
export function roster(plan: TravelPlan, journey: Journey, now: number, pace: Pace, max = 3): RosterSector[] {
  if (!journey.currentLeg || (pace !== "real" && pace <= 0)) return [];
  const cities = [plan.departureId, ...plan.stops], out: RosterSector[] = [];
  let at = now;
  for (let i = journey.currentLeg.index; i < plan.stops.length && out.length < max; i++) {
    const fromId = cities[i]!, toId = cities[i + 1]!;
    const km = i === journey.currentLeg.index ? journey.currentLeg.remainingKm : legDistanceKm(fromId, toId);
    const rate = legRate(fromId, toId, pace), ms = (km / rate) * MIN;
    out.push({ flight: flightNumber(fromId, toId), fromId, toId, std: at, sta: at + ms, blockMin: Math.ceil(km / rate) });
    at += ms;
  }
  return out;
}
