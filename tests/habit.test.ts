import { describe, expect, it } from "vitest";
import { bookingIcs, firstDeparture, googleCalendarUrl } from "@/features/habit/booking";
import { weekRange, weekRecap } from "@/features/habit/recap";
import { computeJourney } from "@/features/travel/journey";
import { readState } from "@/store/state";

const at = (d: number, h = 12, m = 0) => new Date(2026, 11, d, h, m).getTime();
describe("weekly recap", () => {
  it("runs Monday to Monday, also across a month end", () => {
    const w = weekRange(at(27, 23, 59)); // a Sunday
    expect([w.from, w.to, w.key]).toEqual([at(21, 0), at(28, 0), "2026-12-21"]);
    expect(weekRange(at(28, 0)).from).toBe(at(28, 0));
    expect(weekRange(at(2), 1).key).toBe("2026-11-23");
  });
  it("gathers flights, cities, first-time countries and written lines of that week only", () => {
    const plan = { departureId: "seoul", stops: ["tokyo", "osaka", "taipei"] };
    const s = (id: string, t: number, log?: string) => ({ id, completedAt: t, focusedMs: 30 * 60_000, kmPerMinute: 50, ...(log ? { log } : {}) });
    const ledger = [s("a", at(18)), s("b", at(22), " wrote it "), s("c", at(23)), s("d", at(28))];
    const w = weekRange(at(22)), r = weekRecap(ledger, computeJourney(plan, ledger).arrivals, w.from, w.to);
    expect([r.flights, r.minutes, r.days]).toEqual([2, 60, 2]);
    expect(r.lines.map((l) => l.text)).toEqual(["wrote it"]);
    expect(r.newCountries).not.toContain("JP"); // Tokyo came the week before
    expect(weekRecap(ledger, [], at(1), at(2)).flights).toBe(0);
  });
});
describe("booking a flight in the calendar", () => {
  it("starts at the next such time and skips the weekend for weekdays", () => {
    expect(firstDeparture({ time: "21:00", repeat: "daily", minutes: 25 }, at(28, 20)).getTime()).toBe(at(28, 21));
    expect(firstDeparture({ time: "21:00", repeat: "daily", minutes: 25 }, at(28, 21)).getTime()).toBe(at(29, 21));
    expect(firstDeparture({ time: "09:00", repeat: "weekdays", minutes: 25 }, at(25, 10)).getTime()).toBe(at(28, 9)); // Friday → Monday
  });
  it("writes a calendar file with an alarm and the same rule for Google", () => {
    const o = { title: "Flight, 25 min", url: "https://x.test/focus", now: at(28, 10) }, b = { time: "21:00", repeat: "weekdays" as const, minutes: 25 };
    const lines = bookingIcs(b, o).split("\r\n");
    for (const l of ["DTSTART:20261228T210000", "DTEND:20261228T212500", "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "SUMMARY:Flight\\, 25 min", "TRIGGER:PT0M"]) expect(lines).toContain(l);
    expect(bookingIcs({ ...b, repeat: "once" }, o)).not.toContain("RRULE");
    const q = new URL(googleCalendarUrl(b, { ...o, timeZone: "Asia/Seoul" })).searchParams;
    expect([q.get("dates"), q.get("recur")]).toEqual(["20261228T210000/20261228T212500", "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"]);
  });
  it("older saves simply have not been asked yet", () => {
    const st = readState(JSON.stringify({ version: 1, ledger: [], plan: null, settings: { recapSeen: 5 } })).state.settings;
    expect([st.noticeAsked, st.recapSeen]).toEqual([false, ""]);
  });
});
