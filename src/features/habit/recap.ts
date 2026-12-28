/** A week of flights gathered onto one page: what you focused on, where it took you, what you wrote down. */
import { getCity } from "@/data";
import type { Arrival, CompletedSession } from "@/features/travel/journey";

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Monday 00:00 of the week `back` weeks before the one holding `now`, and the Monday after it (local time). */
export function weekRange(now: number, back = 0): { from: number; to: number; key: string } {
  const d = new Date(now);
  const monday = (weeks: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) - weeks * 7);
  const from = monday(back);
  return { from: from.getTime(), to: monday(back - 1).getTime(), key: dayKey(from) };
}

export interface Recap { minutes: number; flights: number; days: number; arrivals: Arrival[]; newCountries: string[]; lines: { id: string; text: string; at: number }[] }

export function weekRecap(ledger: readonly CompletedSession[], arrivals: readonly Arrival[], from: number, to: number): Recap {
  const inside = (t: number) => t >= from && t < to;
  const flown = ledger.filter((s) => inside(s.completedAt)), landed = arrivals.filter((a) => inside(a.arrivedAt));
  const before = new Set(arrivals.filter((a) => a.arrivedAt < from).map((a) => getCity(a.cityId).countryCode));
  return {
    minutes: Math.round(flown.reduce((m, s) => m + s.focusedMs, 0) / 60_000),
    flights: flown.length,
    days: new Set(flown.map((s) => dayKey(new Date(s.completedAt)))).size,
    arrivals: landed,
    newCountries: [...new Set(landed.map((a) => getCity(a.cityId).countryCode))].filter((c) => !before.has(c)),
    lines: flown.flatMap((s) => (s.log?.trim() ? [{ id: s.id, text: s.log.trim(), at: s.completedAt }] : [])),
  };
}
