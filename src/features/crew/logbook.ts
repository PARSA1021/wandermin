/**
 * A crew logbook built from the boarding passes: one line per sector flown (leg landed), with block time
 * (focus minutes on that leg) and UTC dates, the way cabin crew keep their flying hours.
 */
import { getCity } from "@/data";
import { buildBoardingPass } from "@/features/tickets/boarding-pass-content";
import { legDistanceKm } from "@/features/travel/graph";
import type { LegPass } from "@/features/tickets/passes";
import type { CompletedSession } from "@/features/travel/journey";

export interface Sector { flight: string; from: string; to: string; dateUtc: string; offUtc: string; onUtc: string; blockMin: number; km: number }
export interface CrewLog { sectors: Sector[]; totalBlockMin: number; monthBlockMin: number; monthSectors: number; longest: Sector | null }

const z = (ms: number) => new Date(ms).toISOString();
/** "1:05" — block time is written hours:minutes. */
export const blockTime = (min: number) => { const m = Math.round(min); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };

export function crewLog(passes: readonly LegPass[], ledger: readonly CompletedSession[], now = Date.now()): CrewLog {
  const sectors: Sector[] = passes.filter((p) => p.arrivedAt !== undefined).map((p) => {
    const c = buildBoardingPass({ ...p, seatPref: "crew" });
    return {
      flight: c.flight, from: getCity(p.fromId).code, to: getCity(p.toId).code,
      dateUtc: z(p.boardedAt).slice(0, 10), offUtc: z(p.boardedAt).slice(11, 16), onUtc: z(p.arrivedAt!).slice(11, 16),
      blockMin: p.minutesFlown, km: Math.round(legDistanceKm(p.fromId, p.toId)),
    };
  });
  const month = z(now).slice(0, 7);
  const focus = ledger; // the ledger holds focus sessions only; breaks are never stored
  const totalBlockMin = focus.reduce((a, s) => a + s.focusedMs / 60000, 0);
  const monthBlockMin = focus.filter((s) => z(s.completedAt).slice(0, 7) === month).reduce((a, s) => a + s.focusedMs / 60000, 0);
  const longest = sectors.reduce<Sector | null>((best, s) => (!best || s.km > best.km ? s : best), null);
  return { sectors: sectors.reverse(), totalBlockMin, monthBlockMin, monthSectors: sectors.filter((s) => s.dateUtc.startsWith(month)).length, longest };
}
