import { pathMinutes, type Pace } from "./time";
import { CITIES, getCity } from "@/data";
import { legDistanceKm, shortestPath, suggestNext } from "./graph";
import { routeRemainingKm, type Journey, type TravelPlan } from "./journey";

export interface NextOption { cityId: string; km: number; via: string[]; newCountry: boolean }

const route = (from: string, to: string): { km: number; via: string[] } | null => {
  const path = shortestPath(from, to);
  if (!path) return null;
  return { km: path.slice(1).reduce((sum, id, i) => sum + legDistanceKm(path[i]!, id), 0), via: path.slice(1, -1) };
};

/**
 * Where to fly after landing: the nearest unvisited neighbours, and — so a trip keeps crossing
 * borders — the closest city in each of the nearest countries not stamped yet.
 */
export function nextOptions(from: string, visitedCities: ReadonlySet<string>, stampedCountries: ReadonlySet<string>, nearbyCount = 3, countryCount = 2): { nearby: NextOption[]; countries: NextOption[] } {
  const nearby = suggestNext(from, visitedCities, nearbyCount).map((s) => ({
    cityId: s.cityId, km: s.km, via: [], newCountry: !stampedCountries.has(getCity(s.cityId).countryCode),
  }));
  const taken = new Set(nearby.map((n) => n.cityId));
  const best = new Map<string, NextOption>();
  for (const c of CITIES) {
    if (c.id === from || visitedCities.has(c.id) || taken.has(c.id) || stampedCountries.has(c.countryCode)) continue;
    const r = route(from, c.id);
    if (!r) continue;
    const prev = best.get(c.countryCode);
    if (!prev || r.km < prev.km) best.set(c.countryCode, { cityId: c.id, km: r.km, via: r.via, newCountry: true });
  }
  // a new country already among the neighbours doesn't need a second slot
  for (const n of nearby) if (n.newCountry) best.delete(getCity(n.cityId).countryCode);
  const countries = [...best.values()].sort((a, b) => a.km - b.km).slice(0, countryCount);
  return { nearby, countries };
}

/** How far a flight may run past the chosen time and still be flown in one session. */
export const FIT_OVER_MIN = 10;

export interface TimedOption extends NextOption { minutes: number; /** Lands within one session of the chosen length. */ fits: boolean }

/**
 * Cities for the time the user has, instead of a time dictated by the nearest city: first the flights
 * that take about `minutes`, then longer ones flown over several sessions, and shorter hops only when
 * nothing else is left. Cities already visited come back only when there are too few new ones.
 */
export function optionsForMinutes(from: string, visited: ReadonlySet<string>, stamped: ReadonlySet<string>, minutes: number, pace: Pace, count = 4): TimedOption[] {
  if (!from || (pace !== "real" && pace <= 0) || minutes <= 0) return [];
  const all: TimedOption[] = [];
  for (const c of CITIES) {
    if (c.id === from) continue;
    const r = route(from, c.id);
    if (!r) continue;
    const time = pathMinutes([from, ...r.via, c.id], pace);
    all.push({ cityId: c.id, km: r.km, via: r.via, newCountry: !stamped.has(c.countryCode), minutes: time, fits: time >= minutes * 0.85 && time <= Math.min(180, minutes + FIT_OVER_MIN) });
  }
  // a new country is worth a few minutes' difference; a detour through other cities costs some
  const off = (o: TimedOption) => Math.abs(o.minutes - minutes) - (o.newCountry ? 3 : 0) + o.via.length * 2;
  const rank = (list: TimedOption[]) => [
    ...list.filter((o) => o.fits).sort((a, b) => off(a) - off(b)),
    ...list.filter((o) => !o.fits && o.minutes > minutes).sort((a, b) => a.minutes - b.minutes),
    ...list.filter((o) => !o.fits && o.minutes <= minutes).sort((a, b) => b.minutes - a.minutes),
  ];
  const fresh = rank(all.filter((o) => !visited.has(o.cityId)));
  return [...fresh, ...(fresh.length < count ? rank(all.filter((o) => visited.has(o.cityId))) : [])].slice(0, count);
}

/**
 * Session length that fits the flight: when the whole flight is only a little longer than the usual
 * session (up to 10 minutes more, within the 180-minute limit), take it in one go instead of leaving a
 * two-minute remainder; otherwise the usual length (the timer still lands with the plane).
 */
export function fitSessionMinutes(usualMinutes: number, flightMs: number | undefined): number {
  if (flightMs === undefined || !Number.isFinite(flightMs) || flightMs <= 0) return usualMinutes;
  const flight = Math.ceil(flightMs / 60000);
  return flight > usualMinutes && flight <= usualMinutes + FIT_OVER_MIN && flight <= 180 ? flight : usualMinutes;
}

/** Find the shortest connected extension destination so total route time reaches `targetMinutes`. */
export function findExtendDestination(
  plan: TravelPlan | null,
  journey: Journey | null,
  targetMinutes: number,
  rate: Pace,
): { cityId: string; stops: string[]; totalKm: number } | null {
  if (!plan || !journey || !journey.currentLeg || rate === "real" || rate <= 0) return null; // in real time every landing ends the session
  const remaining = routeRemainingKm(plan, journey);
  const neededKm = targetMinutes * rate;
  if (remaining >= neededKm) return null;

  const from = plan.stops.at(-1) ?? plan.departureId;
  const visited = new Set([plan.departureId, ...plan.stops]);
  let best: { cityId: string; stops: string[]; totalKm: number } | null = null;

  for (const c of CITIES) {
    if (c.id === from || visited.has(c.id)) continue;
    const r = route(from, c.id);
    if (!r) continue;
    const totalKm = remaining + r.km;
    if (totalKm >= neededKm && (!best || totalKm < best.totalKm)) {
      best = { cityId: c.id, stops: [...r.via, c.id], totalKm };
    }
  }
  return best;
}
