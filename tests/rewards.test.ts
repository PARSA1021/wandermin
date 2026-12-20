import { describe, expect, it } from "vitest";
import { computeBadges, computeFlightStats, getPilotRank, localDayKey } from "@/features/travel/rewards";
import { computeJourney, type CompletedSession, type TravelPlan } from "@/features/travel/journey";

const DAY = 86_400_000;
const BASE = Date.UTC(2026, 10, 10, 12, 0); // 2026-11-10T12:00Z = 21:00 KST

describe("pilot rank", () => {
  it("starts as cadet and progresses through tiers", () => {
    expect(getPilotRank(0).current.id).toBe("cadet");
    expect(getPilotRank(1500).current.id).toBe("officer");
    expect(getPilotRank(5000).current.id).toBe("captain");
    expect(getPilotRank(15000).current.id).toBe("senior");
    expect(getPilotRank(40075).current.id).toBe("globe");
    expect(getPilotRank(120000)).toMatchObject({ current: { id: "legend" }, next: null, progress: 1, kmToNext: 0 });
  });
});

describe("flight stats & streaks", () => {
  const plan: TravelPlan = { departureId: "seoul", stops: ["tokyo", "osaka"] };
  const s = (id: string, dayOffset: number, min: number, nonstop = true): CompletedSession => ({
    id, completedAt: BASE + dayOffset * DAY, focusedMs: min * 60_000, kmPerMinute: 50, nonstop,
  });

  it("keeps yesterday's streak alive until today ends (shame-free)", () => {
    const ledger = [s("a", -2, 25), s("b", -1, 25)];
    const j = computeJourney(plan, ledger);
    const stats = computeFlightStats(ledger, j, "seoul", 50, BASE, "Asia/Seoul");
    expect(stats.currentStreak).toBe(2);
    expect(stats.bestStreak).toBe(2);
    expect(stats.todayMinutes).toBe(0);
    expect(stats.dailyGoalMet).toBe(false);
  });

  it("breaks currentStreak only after a full missed day while preserving bestStreak", () => {
    const ledger = [s("a", -4, 30), s("b", -3, 30), s("c", -2, 30)];
    const j = computeJourney(plan, ledger);
    const stats = computeFlightStats(ledger, j, "seoul", 50, BASE, "Asia/Seoul");
    expect(stats.currentStreak).toBe(0);
    expect(stats.bestStreak).toBe(3);
  });

  it("computes daily goal progress, 28-day heatmap, and badges", () => {
    const ledger = [s("a", -2, 25, true), s("b", -1, 25, true), s("c", 0, 50, true)];
    const j = computeJourney(plan, ledger);
    const stats = computeFlightStats(ledger, j, "seoul", 50, BASE, "Asia/Seoul");
    expect(stats.todayMinutes).toBe(50);
    expect(stats.dailyGoalMet).toBe(true);
    expect(stats.currentStreak).toBe(3);
    expect(stats.last28Days).toHaveLength(28);
    expect(stats.last28Days.at(-1)).toMatchObject({ dayKey: localDayKey(BASE, "Asia/Seoul"), level: 4 });

    const badges = computeBadges(stats, j);
    const byId = Object.fromEntries(badges.map((b) => [b.id, b.earned]));
    expect(byId["first-flight"]).toBe(true);
    expect(byId["first-postcard"]).toBe(true);
    expect(byId["nonstop-ace"]).toBe(true);
    expect(byId["streak-3"]).toBe(true);
    expect(byId["around-world"]).toBe(false);
  });

  it("aggregates focus activity breakdown and flight task completion", () => {
    const ledger: CompletedSession[] = [
      { id: "a1", completedAt: BASE, focusedMs: 60 * 60_000, kmPerMinute: 50, activity: "studying", note: "Ch.1", noteDone: true },
      { id: "a2", completedAt: BASE + 1000, focusedMs: 30 * 60_000, kmPerMinute: 50, activity: "programming", note: "Fix bug", noteDone: false },
      { id: "a3", completedAt: BASE + 2000, focusedMs: 10 * 60_000, kmPerMinute: 50, activity: "TOEIC" },
    ];
    const stats = computeFlightStats(ledger, null, "seoul", 50, BASE, "Asia/Seoul");
    expect(stats.noteTotalCount).toBe(2);
    expect(stats.noteDoneCount).toBe(1);
    expect(stats.activityBreakdown).toEqual([
      { key: "studying", isPreset: true, minutes: 60, sessions: 1, pct: 60 },
      { key: "programming", isPreset: true, minutes: 30, sessions: 1, pct: 30 },
      { key: "TOEIC", isPreset: false, minutes: 10, sessions: 1, pct: 10 },
    ]);
  });
});

