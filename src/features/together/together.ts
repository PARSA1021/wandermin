/**
 * Flying together without a server: a link carries when the flight leaves and lands, and every phone
 * keeps that time by its own clock. Nobody is told who joined; the postcards afterwards say so.
 */
import { CITIES } from "@/data";
import { currentRate, legRate, paceOf } from "@/features/travel/time";
import { packFlight, unpackFlight } from "@/features/mail/compact";
import { MAIL_NAME_MAX, cleanLine } from "@/features/mail/mail";
import { hasLeg, legDistanceKm, suggestNext } from "@/features/travel/graph";
import { computeJourney, rerouteTo, routeRemainingKm, type TravelPlan } from "@/features/travel/journey";
import type { AppState } from "@/store/state";

export interface SharedFlight {
  fromId: string;
  cityId: string;
  /** Epoch ms, whole seconds. */
  departAt: number;
  landAt: number;
  /** Who is asking; may be empty. */
  name: string;
}
/** A shared flight this device is waiting for. */
export interface Gate extends SharedFlight { host: boolean; note?: string }

/** Boarding late is fine while there is still something to share. */
export const MIN_JOIN_MS = 3 * 60_000;
export const WAIT_MINUTES = [5, 10, 30] as const;
const KNOWN = new Set(CITIES.map((c) => c.id));
const MAX_CODE = 300, HOUR = 3_600_000;

export function checkFlight(f: Partial<SharedFlight> | null | undefined): SharedFlight | null {
  if (!f || typeof f.fromId !== "string" || typeof f.cityId !== "string" || !KNOWN.has(f.fromId) || !KNOWN.has(f.cityId) || !hasLeg(f.fromId, f.cityId)) return null;
  const { departAt, landAt } = f;
  if (typeof departAt !== "number" || typeof landAt !== "number" || !(departAt > Date.UTC(2020, 0, 1) && departAt < Date.UTC(2100, 0, 1))) return null;
  if (!(landAt - departAt >= 60_000 && landAt - departAt <= 3 * HOUR)) return null;
  return { fromId: f.fromId, cityId: f.cityId, departAt, landAt, name: cleanLine(f.name, MAIL_NAME_MAX) };
}

export function flightPath(f: SharedFlight, lang: "ko" | "en" | "ja" = "ko"): string {
  const s = Math.floor(f.departAt / 1000);
  return `/fly/${f.cityId}${lang === "ko" ? "" : `/${lang}`}#${packFlight({ fromId: f.fromId, departs: s, seconds: Math.round(f.landAt / 1000) - s, name: cleanLine(f.name, MAIL_NAME_MAX) })}`;
}

export function readFlight(cityId: string, hash: string): SharedFlight | null {
  const code = hash.replace(/^#/, "");
  if (!code || code.length > MAX_CODE) return null;
  try { const p = unpackFlight(code); return checkFlight({ cityId, fromId: p.fromId, departAt: p.departs * 1000, landAt: (p.departs + p.seconds) * 1000, name: p.name }); } catch { return null; }
}

/** The stretch friends see: the last hop if the session lands the plane, otherwise the hop being flown. */
export function sharedLeg(state: AppState, lands: boolean): { fromId: string; cityId: string } | null {
  const leg = state.plan && computeJourney(state.plan, state.ledger).currentLeg;
  if (!state.plan || !leg) return null;
  const cities = [state.plan.departureId, ...state.plan.stops];
  return lands && state.settings.speedMode !== "real" ? { fromId: cities.at(-2)!, cityId: cities.at(-1)! } : { fromId: leg.fromId, cityId: leg.toId };
}

export interface Boarding { plan: TravelPlan; kmPerMinute: number; ms: number; /** Lands in the friend's city, not only at the same moment. */ same: boolean }

/** How this person flies along. Someone new takes the same plane; someone on a trip keeps their own route. */
export function boardingFor(state: AppState, f: SharedFlight, now: number, host = false): Boarding {
  const real = paceOf(state.settings.speedMode);
  const ms = Math.ceil((f.landAt - Math.max(now, f.departAt)) / 1000) * 1000;
  // a speed that lands exactly on time; rounded up, so the last metre is never missing
  const pace = (km: number) => Math.max(1, Math.ceil((km / (ms / 60_000)) * 1000 + 1) / 1000);
  if (!state.plan) {
    const need = pace(legDistanceKm(f.fromId, f.cityId)), same = need <= 1000;
    return { plan: { departureId: f.fromId, stops: [f.cityId], addedAt: [now] }, kmPerMinute: same ? need : legRate(f.fromId, f.cityId, real), ms, same };
  }
  let plan = state.plan, journey = computeJourney(plan, state.ledger);
  if (!host && !journey.currentLeg) {
    const here = journey.lastCityId;
    const goal = here !== f.cityId ? f.cityId : suggestNext(here, new Set([here]), 1)[0]?.cityId ?? f.fromId;
    plan = rerouteTo(plan, journey, goal, now);
    journey = computeJourney(plan, state.ledger);
  }
  const usual = currentRate(journey, real);
  const left = real === "real" ? journey.currentLeg?.remainingKm ?? 0 : routeRemainingKm(plan, journey), need = pace(left);
  const same = !host && (real === "real" ? journey.currentLeg?.toId : plan.stops.at(-1)) === f.cityId && need <= usual * 2;
  return same ? { plan, kmPerMinute: need, ms, same } : { plan, kmPerMinute: usual, ms: left > 0 ? Math.min(ms, Math.max(60_000, Math.ceil((left / usual) * 60) * 1000)) : ms, same: host };
}
