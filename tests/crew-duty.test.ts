import { describe, expect, it } from "vitest";
import { PHASES, phaseAt, phaseStarts, roster, seatbeltOn } from "@/features/crew/duty";
import { computeJourney } from "@/features/travel/journey";

const M = 60_000;
describe("crew duty", () => {
  it("goes through every phase in order, on short and long flights", () => {
    for (const min of [5, 7, 15, 25, 90, 180]) {
      const s = phaseStarts(min * M), starts = PHASES.map((p) => s[p]);
      expect(starts, String(min)).toEqual([...starts].sort((a, b) => a - b));
      expect(new Set(Array.from({ length: 1000 }, (_, i) => phaseAt((i / 1000) * min * M, min * M))).size, String(min)).toBe(5);
    }
    expect(phaseAt(15 * M, 25 * M)).toBe("descent");
    expect(phaseAt(15 * M - 1, 25 * M)).toBe("cruise");
    expect(PHASES.filter((p) => !seatbeltOn(p))).toEqual(["cruise"]);
  });
  it("lists the sectors ahead back to back, counting only what is left of the current one", () => {
    const plan = { departureId: "seoul", stops: ["tokyo", "osaka"] };
    const r = roster(plan, computeJourney(plan, [{ id: "a", completedAt: 1, focusedMs: 10 * M, kmPerMinute: 50 }]), 1e12, 50);
    expect(r.map((x) => x.toId)).toEqual(["tokyo", "osaka"]);
    expect(r[0]!.blockMin).toBe(13);
    expect(r[1]!.std).toBe(r[0]!.sta);
    expect(r[0]!.flight).toMatch(/^AM \d{3}$/);
  });
});
