import { describe, expect, it } from "vitest";
import { blockTime, crewLog } from "@/features/crew/logbook";
import { legPasses } from "@/features/tickets/passes";

const M = 60_000;
const plan = { departureId: "seoul", stops: ["tokyo", "osaka"] };
const at = Date.UTC(2026, 11, 20, 1, 0);
const ledger = [
  { id: "a", startedAt: at, completedAt: at + 30 * M, focusedMs: 30 * M, kmPerMinute: 50 },
  { id: "b", startedAt: at + 60 * M, completedAt: at + 90 * M, focusedMs: 30 * M, kmPerMinute: 50 },
];

describe("crew logbook", () => {
  it("writes block time as h:mm", () => {
    expect(blockTime(0)).toBe("0:00");
    expect(blockTime(65)).toBe("1:05");
  });
  it("logs landed sectors newest first, in UTC, with totals for the month", () => {
    const log = crewLog(legPasses(plan, ledger, "Asia/Seoul", "crew"), ledger, Date.UTC(2026, 11, 26));
    expect(log.sectors.length).toBeGreaterThanOrEqual(1);
    expect(log.sectors.at(-1)).toMatchObject({ from: "SEL", to: "TYO", dateUtc: "2026-12-20", offUtc: "01:00" });
    expect(log.totalBlockMin).toBe(60);
    expect(log.monthBlockMin).toBe(60);
    expect(log.longest?.km).toBe(Math.max(...log.sectors.map((s) => s.km)));
  });
  it("starts empty", () => {
    expect(crewLog([], [], Date.now())).toMatchObject({ sectors: [], totalBlockMin: 0, longest: null });
  });
});
