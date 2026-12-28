import { describe, expect, it } from "vitest";
import { boardingFor, flightPath, readFlight, type SharedFlight } from "@/features/together/together";
import { computeJourney } from "@/features/travel/journey";
import { initialState, readState, reduce, type AppState } from "@/store/state";

const T = Date.UTC(2026, 11, 28, 7, 0), MIN = 60_000;
const f: SharedFlight = { fromId: "seoul", cityId: "busan", departAt: T, landAt: T + 7 * MIN, name: "성민" };
const open = (path: string) => { const [p, h] = path.split("#"); return readFlight(p!.split("/")[2]!, `#${h}`); };
const onTrip = (): AppState => reduce(reduce(initialState(), { type: "choose-departure", departureId: "seoul" }), { type: "set-destination", cityId: "tokyo", now: T - MIN });
const fly = (s: AppState, now: number, host = false) => reduce(reduce(s, { type: "gate", gate: { ...f, host } }), { type: "board", id: "x", now });
const land = (s: AppState) => reduce(s, { type: "reconcile", now: f.landAt + 1000 });

describe("an invitation link", () => {
  it("carries the times to the second, short, and keeps the name out of the address a server sees", () => {
    const path = flightPath({ ...f, departAt: T + 13_000, landAt: T + 433_000 }, "en");
    expect(open(path)).toEqual({ ...f, departAt: T + 13_000, landAt: T + 433_000 });
    expect(path).toMatch(/^\/fly\/busan\/en#[0-9A-Za-z]{10,60}$/);
  });
  it("refuses a damaged one, a postcard, and impossible flights", () => {
    const code = flightPath(f).split("#")[1]!;
    for (let n = 0; n < code.length; n++) expect(readFlight("busan", code.slice(0, n))).toBeNull();
    expect(open(flightPath({ ...f, landAt: T + 5 * 3_600_000 }))).toBeNull();
    expect(open(flightPath({ ...f, fromId: "busan" }))).toBeNull();
  });
});

describe("boarding with a friend", () => {
  it.each([["on time", 0], ["a little late", 3 * MIN + 400]])("someone new lands in the same city at the same moment: %s", (_, late) => {
    const s = fly(initialState(), T + late);
    expect(Math.abs(s.active!.startedAt + s.active!.plannedMs - f.landAt)).toBeLessThan(1000);
    expect(s.replyTo).toEqual({ name: "성민", write: true });
    const done = land(s);
    expect(done.pendingArrivals).toEqual(["busan"]);
    expect(done.ledger[0]!.focusedMs).toBe(s.active!.plannedMs); // only what was really focused
  });
  it("someone on a trip keeps their route and speed, and lands at the same moment", () => {
    const s = fly(onTrip(), T);
    expect(s.plan!.stops).toEqual(onTrip().plan!.stops);
    expect(s.active).toMatchObject({ plannedMs: 7 * MIN, kmPerMinute: 50, together: { name: "성민", same: false } });
  });
  it("someone between trips heads for the friend's city, or the next one if already there", () => {
    const there = land(fly(initialState(), T));
    const again = boardingFor(there, { ...f, departAt: T + 60 * MIN, landAt: T + 85 * MIN }, T + 60 * MIN);
    expect(again.plan.stops.at(-1)).not.toBe("busan");
    expect(computeJourney(again.plan, there.ledger).currentLeg).not.toBeNull();
  });
  it("the host's own flight is untouched, and goes on for the time chosen", () => {
    const s = fly(onTrip(), T, true);
    expect(s.active).toMatchObject({ plannedMs: 7 * MIN, kmPerMinute: 50, together: { name: "", same: true } });
    expect(s.replyTo).toBeNull();
  });
  it("too late, twice, or while already flying: nothing starts", () => {
    expect(fly(initialState(), f.landAt - 2 * MIN)).toMatchObject({ active: null, gate: null, plan: null });
    const s = fly(initialState(), T);
    expect(reduce(s, { type: "board", id: "y", now: T + 1000 }).active).toEqual(s.active);
    expect(reduce(s, { type: "gate", gate: { ...f, host: false } })).toBe(s);
  });
  it("the gate survives a restart, a broken one is dropped, and an old save has none", () => {
    const s = reduce(initialState(), { type: "gate", gate: { ...f, host: true, note: "보고서" } });
    expect(readState(JSON.stringify(s)).state.gate).toEqual(s.gate);
    expect(readState(JSON.stringify({ ...s, gate: { ...f, cityId: "atlantis" } })).state.gate).toBeNull();
    expect(readState(JSON.stringify({ ...s, gate: undefined })).state.gate).toBeNull();
  });
});
