import { describe, expect, it } from "vitest";
import { LEGS } from "@/data";
import times from "@/data/flight-times.json";
import { createI18n } from "@/i18n";
import { legDistanceKm } from "@/features/travel/graph";
import { blockMinutes, firstFlightMinutes, isEstimated, legRate, pathMinutes } from "@/features/travel/time";
import { findExtendDestination } from "@/features/travel/next";
import { computeJourney } from "@/features/travel/journey";
import { flightLeftMs, initialState, reduce, type AppState } from "@/store/state";

const T = Date.UTC(2026, 11, 28);
const trip = (to: string): AppState => reduce(reduce(reduce(initialState(), { type: "settings", patch: { speedMode: "real" } }), { type: "choose-departure", departureId: "seoul" }), { type: "set-destination", cityId: to, now: T });

describe("real flight times", () => {
  it("exist for every route, both ways, at a speed an airliner could keep", () => {
    for (const { from, to } of LEGS) for (const [a, b] of [[from, to], [to, from]] as const) {
      expect(times.minutes, `${a}>${b}`).toHaveProperty([`${a}>${b}`]);
      const m = blockMinutes(a, b), kmh = legDistanceKm(a, b) / (m / 60);
      expect(m).toBeGreaterThanOrEqual(30); expect(kmh, `${a}>${b}`).toBeLessThan(960);
      if (legDistanceKm(a, b) > 1500) expect(kmh, `${a}>${b}`).toBeGreaterThan(400);
    }
  });
  it("match the timetable, and differ by direction", () => {
    expect([blockMinutes("seoul", "budapest"), blockMinutes("budapest", "seoul")]).toEqual([770, 640]);
    expect([blockMinutes("seoul", "busan"), blockMinutes("london", "new-york"), blockMinutes("new-york", "london")]).toEqual([70, 490, 425]);
    expect([isEstimated("seoul", "busan"), isEstimated("cape-town", "sydney")]).toEqual([false, true]);
  });
  it("add up along a path; one session flies only the first stretch", () => {
    const path = ["seoul", "busan", "fukuoka"];
    expect(pathMinutes(path, "real")).toBe(70 + blockMinutes("busan", "fukuoka"));
    expect(firstFlightMinutes(path, "real")).toBe(70);
    expect(firstFlightMinutes(path, 50)).toBe(pathMinutes(path, 50));
  });
  it("end the session exactly at the landing, never at a later stop", () => {
    let s = trip("fukuoka"); s = { ...s, plan: { ...s.plan!, stops: ["busan", "fukuoka"], addedAt: [T, T] } };
    expect(Math.ceil(flightLeftMs(s)! / 60_000)).toBe(70);
    s = reduce(s, { type: "start", id: "a", minutes: 180, activity: "studying", now: T });
    expect(s.active!.kmPerMinute).toBe(legRate("seoul", "busan", "real"));
    s = reduce(s, { type: "reconcile", now: T + 71 * 60_000 });
    expect(s.pendingArrivals).toEqual(["busan"]);
    expect(computeJourney(s.plan!, s.ledger).currentLeg).toMatchObject({ toId: "fukuoka", travelledKm: 0 });
    expect(findExtendDestination(s.plan, computeJourney(s.plan!, s.ledger), 180, "real")).toBeNull();
  });
  it("carry on a long flight over several sessions", () => {
    let s = trip("budapest");
    for (let i = 0; i < 5; i++) { s = reduce(s, { type: "start", id: `s${i}`, minutes: 180, activity: "studying", now: T + i * 1e7 * 2 }); s = reduce(s, { type: "reconcile", now: T + i * 2e7 + 181 * 60_000 }); }
    expect(s.pendingArrivals).toEqual(["budapest"]);
    expect(Math.round(s.ledger.reduce((m, x) => m + x.focusedMs, 0) / 60_000)).toBe(770);
  });
  it("read as hours and minutes", () => {
    const t = (l: "ko" | "en") => createI18n({ initial: l, storage: null }).t;
    expect(t("ko")("timer.duration", { count: 770 })).toBe("12시간 50분");
    expect(t("ko")("timer.duration", { count: 25 })).toBe("25분");
    expect(t("ko")("home.leftTo", { city: "부다페스트", minutes: 180 })).toBe("부다페스트까지 3시간 남았어요");
    expect(t("en")("home.leftTo", { city: "Budapest", minutes: 770 })).toBe("12 h 50 min left to Budapest");
  });
});
