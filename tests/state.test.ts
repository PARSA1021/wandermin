import { describe, expect, it } from "vitest";
import { initialState, parseBackup, parseState, plannedSessionMs, reduce, type AppState } from "@/store/state";
import { computeJourney } from "@/features/travel/journey";
import { legPasses, livePass } from "@/features/tickets/passes";
import { legDistanceKm } from "@/features/travel/graph";

const T = Date.UTC(2026, 10, 4, 13, 0);
const min = 60_000;

function trip(): AppState {
  let s = reduce(initialState(), { type: "choose-departure", departureId: "seoul" });
  s = reduce(s, { type: "set-destination", cityId: "tokyo", now: T - 60_000 });
  return s;
}

describe("app state", () => {
  it("plans a first flight and records an arrival after a 25-minute session", () => {
    let s = trip();
    expect(s.plan).toEqual({ departureId: "seoul", stops: ["tokyo"], addedAt: [T - 60_000] });
    s = reduce(s, { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    expect(s.active?.id).toBe("s1");
    s = reduce(s, { type: "reconcile", now: T + 10 * min });
    expect(s.active).not.toBeNull(); // not due yet
    s = reduce(s, { type: "reconcile", now: T + s.active!.plannedMs + 1000 }); // lands just before 25 min
    expect(s.active).toBeNull();
    expect(s.ledger).toHaveLength(1);
    expect(s.pendingArrivals).toEqual(["tokyo"]);
    expect(s.notice).toBeNull(); // the user was there when it ended
    s = reduce(s, { type: "ack-arrival", cityId: "tokyo" });
    expect(s.pendingArrivals).toEqual([]);
  });

  it("says so honestly when a session finished while the app was closed", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    const planned = s.active!.plannedMs; // Seoul → Tokyo lands after ~23 of the 25 minutes
    s = reduce(s, { type: "reconcile", now: T + 2 * 60 * min });
    expect(s.notice).toEqual({ kind: "completed-while-away", minutes: Math.round(planned / min) });
    expect(s.ledger[0]!.completedAt).toBe(T + planned);
  });

  it("does not record a cancelled session as travel", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "reading", now: T });
    s = reduce(s, { type: "cancel", now: T + 10 * min });
    expect(s.ledger).toHaveLength(0);
    expect(s.cancelled[0]).toMatchObject({ id: "s1", focusedMs: 10 * min });
  });

  it("cannot double-record when two tabs finish the same session", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    const a = reduce(s, { type: "finish", now: T + 25 * min });
    const replay = { ...a, active: s.active }; // the other tab still holds the active session
    s = reduce(replay, { type: "finish", now: T + 25 * min });
    expect(s.ledger).toHaveLength(1);
  });

  it("locks the departure once travelling and ignores re-planning mid-session", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    expect(reduce(s, { type: "set-destination", cityId: "osaka" }).plan).toEqual(s.plan);
    s = reduce(s, { type: "finish", now: T + 25 * min });
    expect(reduce(s, { type: "choose-departure", departureId: "paris" }).plan?.departureId).toBe("seoul");
  });

  it("falls back to a fresh state on corrupt or foreign storage", () => {
    expect(parseState("{nope")).toEqual(initialState());
    expect(parseState(JSON.stringify({ version: 99 }))).toEqual(initialState());
    const s = reduce(trip(), { type: "settings", patch: { locale: "ja" } });
    expect(parseState(JSON.stringify(s))).toEqual(s);
  });
});

describe("boarding passes from the ledger", () => {
  const plan = { departureId: "seoul", stops: ["tokyo", "osaka"] };
  const km1 = legDistanceKm("seoul", "tokyo");

  it("issues one pass per leg and marks arrival inside the session that crossed the line", () => {
    const ledger = [{ id: "a", completedAt: T + 25 * min, focusedMs: 25 * min, kmPerMinute: 50 }];
    const [p1, p2] = legPasses(plan, ledger, "Asia/Seoul");
    expect(p1).toMatchObject({ fromId: "seoul", toId: "tokyo", boardedAt: T, sessions: 1 });
    expect(p1!.arrivedAt).toBeCloseTo(T + (km1 / 50) * min, -2);
    expect(p2).toMatchObject({ fromId: "tokyo", toId: "osaka", sessions: 1 });
    expect(p2!.arrivedAt).toBeUndefined();
    expect(p2!.boardedAt).toBeCloseTo(p1!.arrivedAt!, -2);
  });

  it("boards at the real start time of the first session, pauses included", () => {
    const ledger = [{ id: "p", completedAt: T + 30 * min, focusedMs: 25 * min, kmPerMinute: 50, startedAt: T }];
    expect(legPasses(plan, ledger, "Asia/Seoul")[0]!.boardedAt).toBe(T);
  });

  it("spreads a long leg over several sessions", () => {
    const longPlan = { departureId: "london", stops: ["new-york"] };
    const ledger = [0, 1, 2].map((i) => ({ id: `s${i}`, completedAt: T + (i + 1) * 3600_000, focusedMs: 25 * min, kmPerMinute: 50 }));
    const [p] = legPasses(longPlan, ledger, "Europe/London");
    expect(p).toMatchObject({ sessions: 3, minutesFlown: 75 });
    expect(p!.arrivedAt).toBeUndefined();
  });

  it("shows a live pass for the running session, boarding a new leg if needed", () => {
    const live = livePass(plan, [], "Asia/Seoul", { startedAt: T, elapsedMinutes: 10, kmPerMinute: 50 });
    expect(live).toMatchObject({ fromId: "seoul", toId: "tokyo", minutesFlown: 10, sessions: 0, boardedAt: T });
    expect(livePass({ departureId: "seoul", stops: [] }, [], "Asia/Seoul", { startedAt: T, elapsedMinutes: 1, kmPerMinute: 50 })).toBeNull();
  });
});

describe("undo and break notices", () => {
  it("restores a cancelled session, counting the gap as a pause", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    s = reduce(s, { type: "cancel", now: T + 10 * min });
    expect(s.active).toBeNull();
    s = reduce(s, { type: "undo-cancel", now: T + 10 * min + 5000 });
    expect(s.active?.id).toBe("s1");
    expect(s.active?.pausedAt).toBeNull();
    expect(s.active?.pausedTotalMs).toBe(5000);
    expect(s.cancelled).toHaveLength(0);
    expect(s.undo).toBeNull();
  });

  it("keeps a paused session paused when undone", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    s = reduce(s, { type: "pause", now: T + 3 * min });
    s = reduce(s, { type: "cancel", now: T + 4 * min });
    s = reduce(s, { type: "undo-cancel", now: T + 4 * min + 1000 });
    expect(s.active?.pausedAt).toBe(T + 3 * min);
  });

  it("expires undo after the window, and a new session clears it", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    s = reduce(s, { type: "cancel", now: T + min });
    expect(reduce(s, { type: "undo-cancel", now: T + min + 60_000 }).active).toBeNull();
    s = reduce(s, { type: "start", id: "s2", minutes: 25, activity: "studying", now: T + 2 * min });
    expect(s.undo).toBeNull();
  });

  it("announces the end of a break that ran out on its own, but not one ended by hand", () => {
    let s = reduce(trip(), { type: "start", id: "b1", kind: "break", minutes: 5, activity: "studying", now: T });
    expect(reduce(s, { type: "reconcile", now: T + 6 * min }).notice).toEqual({ kind: "break-over" });
    expect(reduce(s, { type: "finish", now: T + 2 * min }).notice).toBeNull();
    s = reduce(s, { type: "reconcile", now: T + 6 * min });
    expect(s.ledger).toHaveLength(0);
  });

  it("reads older saved state without the new fields", () => {
    const old = JSON.stringify({ ...trip(), settings: { locale: "ko", reduceMotion: false, defaultMinutes: 25, activity: "studying", wakeLock: false }, undo: undefined });
    const s = parseState(old);
    expect(s.settings.theme).toBe("system");
    expect(s.undo).toBeNull();
  });
});

describe("backup restore", () => {
  it("accepts an exported backup and drops any running session", () => {
    let s = reduce(trip(), { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    s = reduce(s, { type: "finish", now: T + 25 * min });
    const withRunning = reduce(s, { type: "start", id: "s2", minutes: 25, activity: "studying", now: T + 30 * min });
    const parsed = parseBackup(JSON.stringify(withRunning));
    expect(parsed).not.toBeNull();
    const fresh = reduce(initialState(), { type: "settings", patch: { theme: "dark" } });
    const restored = reduce(fresh, { type: "import", state: parsed! });
    expect(restored.ledger).toHaveLength(1);
    expect(restored.active).toBeNull();
    expect(restored.settings.theme).toBe("dark"); // device look is kept
  });

  it("rejects files that aren't backups", () => {
    expect(parseBackup("not json")).toBeNull();
    expect(parseBackup(JSON.stringify({ hello: 1 }))).toBeNull();
    expect(parseBackup(JSON.stringify({ version: 1, ledger: [{ id: 3 }], plan: null }))).toBeNull();
  });
});

describe("sessions land with the plane", () => {
  it("shortens a focus session to the flight time left, so the pass and the timer finish together", () => {
    let st = reduce(initialState(), { type: "choose-departure", departureId: "seoul" });
    st = reduce(st, { type: "set-destination", cityId: "osaka", now: T - 1000 });
    const { ms, capped } = plannedSessionMs(st, 25);
    expect(capped).toBe(true);
    const flightMs = (legDistanceKm("seoul", "osaka") / 50) * 60000;
    expect(ms).toBeGreaterThanOrEqual(flightMs);
    expect(ms - flightMs).toBeLessThan(1000);
    st = reduce(st, { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    expect(st.active!.plannedMs).toBe(ms);
    st = reduce(st, { type: "reconcile", now: T + ms });
    expect(st.active).toBeNull();
    expect(st.pendingArrivals).toEqual(["osaka"]);
    const j = computeJourney(st.plan!, st.ledger);
    expect(j.totalKm).toBeCloseTo(legDistanceKm("seoul", "osaka"), 6);
  });

  it("keeps the chosen length when the flight is longer, and never caps breaks", () => {
    let st = reduce(initialState(), { type: "choose-departure", departureId: "seoul" });
    st = reduce(st, { type: "set-destination", cityId: "tokyo", now: T - 1000 }); // ~23 min
    expect(plannedSessionMs(st, 15)).toEqual({ ms: 15 * 60000, capped: false });
    const brk = reduce(st, { type: "start", id: "b", minutes: 30, activity: "studying", kind: "break", now: T });
    expect(brk.active!.plannedMs).toBe(30 * 60000);
  });

  it("picking a new city after arriving never produces an arrival by itself", () => {
    let st = reduce(initialState(), { type: "choose-departure", departureId: "seoul" });
    st = reduce(st, { type: "set-destination", cityId: "osaka", now: T - 1000 });
    st = reduce(st, { type: "start", id: "s1", minutes: 25, activity: "studying", now: T });
    st = reduce(st, { type: "reconcile", now: T + 40 * min });
    st = reduce(st, { type: "ack-arrival", cityId: "osaka" });
    st = reduce(st, { type: "set-destination", cityId: "kyoto", now: T + 41 * min });
    expect(st.pendingArrivals).toEqual([]);
    const j = computeJourney(st.plan!, st.ledger);
    expect(j.currentLeg?.toId).toBe("kyoto");
    expect(j.currentLeg?.travelledKm).toBe(0);
  });
});

describe("flight to-do notes", () => {
  it("keeps the note with the session, asks once, and carries it over when not finished", () => {
    let s = reduce(trip(), { type: "start", id: "n1", minutes: 15, activity: "studying", note: "  영어 단어 2장  ", now: T });
    expect(s.active!.note).toBe("영어 단어 2장");
    s = reduce(s, { type: "finish", now: T + 15 * min });
    expect(s.ledger[0]!.note).toBe("영어 단어 2장");
    expect(s.noteReview).toBe("n1");
    s = reduce(s, { type: "note-result", sessionId: "n1", done: false });
    expect(s.noteReview).toBeNull();
    expect(s.ledger[0]!.noteDone).toBe(false);
    expect(s.draftNote).toBe("영어 단어 2장"); // offered again on the next flight
    s = reduce(s, { type: "start", id: "n2", minutes: 5, activity: "studying", note: s.draftNote, now: T + 20 * min });
    expect(s.draftNote).toBe("");
    s = reduce(s, { type: "finish", now: T + 25 * min });
    s = reduce(s, { type: "note-result", sessionId: "n2", done: true });
    expect(s.ledger.find((x) => x.id === "n2")!.noteDone).toBe(true);
    expect(s.draftNote).toBe("");
  });

  it("never asks about a note on a session too short to record, or on breaks", () => {
    let s = reduce(trip(), { type: "start", id: "n3", minutes: 15, activity: "studying", note: "읽기", now: T });
    s = reduce(s, { type: "finish", now: T + 30_000 });
    expect(s.noteReview).toBeNull();
    s = reduce(s, { type: "start", id: "b1", minutes: 5, activity: "studying", kind: "break", note: "x", now: T + min });
    expect(s.active!.note).toBeUndefined();
  });

  it("old saves without the new fields still load", () => {
    const old = { ...initialState() } as Partial<AppState>;
    delete old.draftNote; delete old.noteReview;
    const s = parseState(JSON.stringify(old));
    expect(s.draftNote).toBe("");
    expect(s.noteReview).toBeNull();
  });
});

describe("very short hops", () => {
  it("a leg under a minute (Osaka → Kyoto, 43 km) still lands: the session runs the minimum recorded minute", () => {
    let st = reduce(initialState(), { type: "choose-departure", departureId: "osaka" });
    st = reduce(st, { type: "set-destination", cityId: "kyoto", now: T - 1000 });
    const { ms } = plannedSessionMs(st, 25);
    expect(ms).toBe(60_000);
    st = reduce(st, { type: "start", id: "k1", minutes: 25, activity: "studying", now: T });
    expect(st.active!.plannedMs).toBe(60_000);
    st = reduce(st, { type: "reconcile", now: T + 61_000 });
    expect(st.ledger).toHaveLength(1);
    expect(st.pendingArrivals).toEqual(["kyoto"]);
    expect(computeJourney(st.plan!, st.ledger).totalKm).toBeCloseTo(legDistanceKm("osaka", "kyoto"), 6);
  });
});

describe("passes agree with the journey", () => {
  it("time left over after the last stop is not shown on the next leg's pass", () => {
    let st = reduce(initialState(), { type: "choose-departure", departureId: "osaka" });
    st = reduce(st, { type: "set-destination", cityId: "kyoto", now: T - 1000 });
    st = reduce(st, { type: "start", id: "k1", minutes: 25, activity: "studying", now: T });
    st = reduce(st, { type: "reconcile", now: T + 61_000 }); // 1 min = 50 km for a 43 km hop
    st = reduce(st, { type: "ack-arrival", cityId: "kyoto" });
    st = reduce(st, { type: "set-destination", cityId: "tokyo", now: T + 2 * min });
    const next = livePass(st.plan!, st.ledger, "Asia/Tokyo", { startedAt: T + 3 * min, elapsedMinutes: 0, kmPerMinute: 50 });
    expect(next!.toId).toBe("tokyo");
    expect(next!.minutesFlown).toBe(0);
    expect(computeJourney(st.plan!, st.ledger).currentLeg!.travelledKm).toBe(0);
  });
});

describe("flight speed modes", () => {
  it("uses 15 km/min in real jetliner mode without rewriting prior express records", () => {
    let st = reduce(trip(), { type: "start", id: "e1", minutes: 25, activity: "studying", now: T });
    expect(st.active!.kmPerMinute).toBe(50);
    st = reduce(st, { type: "finish", now: T + 25 * min });
    st = reduce(st, { type: "ack-arrival", cityId: "tokyo" });
    st = reduce(st, { type: "set-destination", cityId: "osaka", now: T + 26 * min });
    st = reduce(st, { type: "settings", patch: { speedMode: "real" } });
    const { ms, capped } = plannedSessionMs(st, 25); // Osaka->Tokyo/Seoul->Osaka? Tokyo->Osaka is 404 km -> 27 min at 15 km/min
    expect(capped).toBe(false);
    expect(ms).toBe(25 * min);
    st = reduce(st, { type: "start", id: "r1", minutes: 25, activity: "studying", now: T + 30 * min });
    expect(st.active!.kmPerMinute).toBe(15);
    expect(st.ledger[0]!.kmPerMinute).toBe(50);
  });

  it("preserves and sanitizes custom activity and duration settings", () => {
    const raw = JSON.stringify({
      ...trip(),
      settings: { ...initialState().settings, defaultMinutes: 40, activity: "custom", customActivity: "   TOEIC Reading Practice Extra Long   " },
    });
    const parsed = parseState(raw);
    expect(parsed.settings.defaultMinutes).toBe(40);
    expect(parsed.settings.activity).toBe("custom");
    expect(parsed.settings.customActivity).toBe("TOEIC Reading Practice Extra L");
  });

  it("extends the route without replacing current stops and supports auto-break", () => {
    let st = reduce(trip(), { type: "settings", patch: { autoBreak: true } });
    st = reduce(st, { type: "extend-destination", cityId: "osaka", now: T });
    expect(st.plan!.stops).toEqual(["tokyo", "osaka"]);
    st = reduce(st, { type: "start", id: "ext1", minutes: 30, activity: "studying", now: T });
    const planned = st.active!.plannedMs;
    st = reduce(st, { type: "reconcile", now: T + planned + 500 });
    expect(st.ledger).toHaveLength(1);
    expect(st.active?.kind).toBe("break");
    expect(st.active?.plannedMs).toBe(5 * min);
  });
});
