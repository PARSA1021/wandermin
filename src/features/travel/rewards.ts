/**
 * Pure, deterministic progression & reward engine derived from the session ledger and journey.
 * Zero extra persisted fields: works retroactively on all existing logs and exported backups.
 */
import { getCity } from "@/data";
import type { CompletedSession, Journey } from "./journey";

export type PilotRankId = "cadet" | "officer" | "captain" | "senior" | "globe" | "legend";

export interface PilotRank {
  id: PilotRankId;
  minKm: number;
  code: string;
}

export const PILOT_RANKS: readonly PilotRank[] = [
  { id: "cadet", minKm: 0, code: "CDT" },
  { id: "officer", minKm: 1_500, code: "FO" },
  { id: "captain", minKm: 5_000, code: "CPT" },
  { id: "senior", minKm: 15_000, code: "SNR" },
  { id: "globe", minKm: 40_075, code: "GLB" },
  { id: "legend", minKm: 100_000, code: "STR" },
] as const;

export interface RankProgress {
  current: PilotRank;
  next: PilotRank | null;
  progress: number;
  kmToNext: number;
  earthLaps: number;
}

export function getPilotRank(totalKm: number): RankProgress {
  const km = Math.max(0, totalKm);
  let idx = 0;
  for (let i = 0; i < PILOT_RANKS.length; i++) {
    if (km >= PILOT_RANKS[i]!.minKm) idx = i;
  }
  const current = PILOT_RANKS[idx]!;
  const next = PILOT_RANKS[idx + 1] ?? null;
  const progress = next ? Math.min(1, Math.max(0, (km - current.minKm) / (next.minKm - current.minKm))) : 1;
  const kmToNext = next ? Math.max(0, Math.ceil(next.minKm - km)) : 0;
  return { current, next, progress, kmToNext, earthLaps: km / 40_075 };
}

/** Local YYYY-MM-DD key in the given time zone (or device local if timeZone is invalid). */
export function localDayKey(epochMs: number, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(epochMs));
  } catch {
    const d = new Date(epochMs);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
}

function addDaysToKey(dayKey: string, deltaDays: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export interface DayCell {
  dayKey: string;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ActivityStat {
  key: string;
  isPreset: boolean;
  minutes: number;
  sessions: number;
  pct: number;
}

const PRESET_ACTIVITY_KEYS = new Set(["studying", "working", "reading", "programming", "writing", "personal", "custom"]);

export interface FlightStats {
  todayMinutes: number;
  dailyGoalMinutes: number;
  dailyProgress: number;
  dailyGoalMet: boolean;
  currentStreak: number;
  bestStreak: number;
  totalSessions: number;
  nonstopCount: number;
  longestSessionMin: number;
  nightFlights: number;
  uniqueCities: number;
  uniqueCountries: number;
  uniqueRegions: number;
  noteDoneCount: number;
  noteTotalCount: number;
  activityBreakdown: ActivityStat[];
  last28Days: DayCell[];
}

export function computeFlightStats(
  ledger: readonly CompletedSession[],
  journey: Journey | null,
  departureId: string | undefined,
  dailyGoalMinutes: number,
  now: number,
  timeZone?: string,
): FlightStats {
  const byDay = new Map<string, number>();
  const byActivity = new Map<string, { minutes: number; sessions: number }>();
  let nonstopCount = 0;
  let longestSessionMin = 0;
  let nightFlights = 0;
  let noteDoneCount = 0;
  let noteTotalCount = 0;

  for (const s of ledger) {
    const key = localDayKey(s.completedAt, timeZone);
    const min = s.focusedMs / 60_000;
    byDay.set(key, (byDay.get(key) ?? 0) + min);
    if (s.nonstop) nonstopCount++;
    if (min > longestSessionMin) longestSessionMin = min;
    if (s.note) {
      noteTotalCount++;
      if (s.noteDone) noteDoneCount++;
    }
    if (s.activity) {
      const prev = byActivity.get(s.activity) ?? { minutes: 0, sessions: 0 };
      byActivity.set(s.activity, { minutes: prev.minutes + min, sessions: prev.sessions + 1 });
    }
    try {
      const hr = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(new Date(s.completedAt)));
      if (hr >= 20 || hr < 5) nightFlights++;
    } catch { /* ignore */ }
  }

  const totalCategorizedMin = [...byActivity.values()].reduce((acc, a) => acc + a.minutes, 0);
  const activityBreakdown: ActivityStat[] = [...byActivity.entries()]
    .map(([key, v]) => ({
      key,
      isPreset: PRESET_ACTIVITY_KEYS.has(key),
      minutes: Math.round(v.minutes),
      sessions: v.sessions,
      pct: totalCategorizedMin > 0 ? Math.round((v.minutes / totalCategorizedMin) * 100) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes || b.sessions - a.sessions);

  const todayKey = localDayKey(now, timeZone);
  const yesterdayKey = addDaysToKey(todayKey, -1);
  const todayMinutes = byDay.get(todayKey) ?? 0;

  // Shame-free streak: stays alive through today even before today's first flight if yesterday was flown
  let currentStreak = 0;
  let cursor = byDay.has(todayKey) ? todayKey : byDay.has(yesterdayKey) ? yesterdayKey : null;
  while (cursor && (byDay.get(cursor) ?? 0) >= 1) {
    currentStreak++;
    cursor = addDaysToKey(cursor, -1);
  }

  // Best streak across all recorded days
  const activeDays = [...byDay.entries()].filter(([, m]) => m >= 1).map(([k]) => k).sort();
  let bestStreak = 0;
  let run = 0;
  let prevDay: string | null = null;
  for (const k of activeDays) {
    if (prevDay && addDaysToKey(prevDay, 1) === k) run++;
    else run = 1;
    if (run > bestStreak) bestStreak = run;
    prevDay = k;
  }

  const cities = new Set(journey?.arrivals.map((a) => a.cityId) ?? []);
  const countries = new Set<string>();
  if (ledger.length > 0 && departureId) countries.add(getCity(departureId).countryCode);
  const regions = new Set<string>();
  for (const id of cities) {
    const c = getCity(id);
    countries.add(c.countryCode);
    regions.add(c.region);
  }

  const goal = Math.max(10, dailyGoalMinutes);
  const last28Days: DayCell[] = [];
  for (let i = 27; i >= 0; i--) {
    const dk = addDaysToKey(todayKey, -i);
    const min = byDay.get(dk) ?? 0;
    const ratio = min / goal;
    const level: 0 | 1 | 2 | 3 | 4 = min < 1 ? 0 : ratio < 0.4 ? 1 : ratio < 0.8 ? 2 : ratio < 1 ? 3 : 4;
    last28Days.push({ dayKey: dk, minutes: min, level });
  }

  return {
    todayMinutes,
    dailyGoalMinutes: goal,
    dailyProgress: Math.min(1, todayMinutes / goal),
    dailyGoalMet: todayMinutes >= goal,
    currentStreak,
    bestStreak,
    totalSessions: ledger.length,
    nonstopCount,
    longestSessionMin: Math.round(longestSessionMin),
    nightFlights,
    uniqueCities: cities.size,
    uniqueCountries: countries.size,
    uniqueRegions: regions.size,
    noteDoneCount,
    noteTotalCount,
    activityBreakdown,
    last28Days,
  };
}

export type BadgeId =
  | "first-flight"
  | "first-postcard"
  | "nonstop-ace"
  | "streak-3"
  | "streak-7"
  | "border-crosser"
  | "explorer-3"
  | "ten-hours"
  | "around-world";

export interface BadgeStatus {
  id: BadgeId;
  code: string;
  earned: boolean;
  current: number;
  target: number;
}

export function computeBadges(stats: FlightStats, journey: Journey | null): BadgeStatus[] {
  const totalKm = Math.round(journey?.totalKm ?? 0);
  const totalMin = Math.round(journey?.totalFocusMinutes ?? 0);
  const defs: { id: BadgeId; code: string; current: number; target: number }[] = [
    { id: "first-flight", code: "01", current: stats.totalSessions, target: 1 },
    { id: "first-postcard", code: "02", current: stats.uniqueCities, target: 1 },
    { id: "nonstop-ace", code: "03", current: stats.nonstopCount, target: 3 },
    { id: "streak-3", code: "04", current: stats.bestStreak, target: 3 },
    { id: "border-crosser", code: "05", current: stats.uniqueCountries, target: 5 },
    { id: "explorer-3", code: "06", current: stats.uniqueRegions, target: 3 },
    { id: "streak-7", code: "07", current: stats.bestStreak, target: 7 },
    { id: "ten-hours", code: "08", current: totalMin, target: 600 },
    { id: "around-world", code: "09", current: totalKm, target: 40_075 },
  ];
  return defs.map((d) => ({
    id: d.id,
    code: d.code,
    earned: d.current >= d.target,
    current: Math.min(d.current, d.target),
    target: d.target,
  }));
}

