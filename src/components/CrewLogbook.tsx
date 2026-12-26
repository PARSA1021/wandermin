"use client";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { legPasses } from "@/features/tickets/passes";
import { blockTime, crewLog } from "@/features/crew/logbook";

/** Crew mode only: a flight logbook — sectors with UTC off/on times and block hours, like a crew's own log. */
export function CrewLogbook({ now }: { now: number }) {
  const { state, timeZone } = useApp();
  const { t, fmt } = useI18n();
  if (state.settings.seatPref !== "crew" || !state.plan) return null;
  const log = crewLog(legPasses(state.plan, state.ledger, timeZone, "crew"), state.ledger, now);
  const tiles: [string, string][] = [
    [t("crew.monthBlock"), blockTime(log.monthBlockMin)],
    [t("crew.monthSectors"), fmt(log.monthSectors)],
    [t("crew.totalBlock"), blockTime(log.totalBlockMin)],
    [t("crew.longest"), log.longest ? `${log.longest.from}–${log.longest.to}` : "—"],
  ];
  return (
    <section id="crew-log" aria-labelledby="crew-log-title" className="scroll-mt-4 overflow-hidden rounded-3xl border border-line bg-card" data-crew-log="">
      <div className="flex items-baseline justify-between gap-3 bg-[#283152] px-5 py-3 text-[#f2d9a0]">
        <h2 id="crew-log-title" className="text-sm font-black tracking-[0.22em]">CREW LOGBOOK · {t("crew.logTitle")}</h2>
        <span className="text-[11px] font-bold tracking-widest">ALL TIMES UTC</span>
      </div>
      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="bg-card px-4 py-3"><p className="text-[11px] text-ink-soft">{label}</p><p className="mt-0.5 text-lg font-bold tabular">{value}</p></div>
        ))}
      </div>
      {log.sectors.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ink-soft">{t("crew.logEmpty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left font-mono text-xs tabular">
            <thead className="text-[10px] tracking-widest text-ink-soft">
              <tr className="border-b border-line">{["DATE", "FLT", "FROM", "TO", "OFF", "ON", "BLOCK"].map((h) => <th key={h} scope="col" className="px-3 py-2 font-bold first:pl-5">{h}</th>)}</tr>
            </thead>
            <tbody>
              {log.sectors.slice(0, 12).map((s, i) => (
                <tr key={`${s.flight}-${s.dateUtc}-${i}`} className="border-b border-line/60 last:border-0">
                  <td className="px-3 py-2 pl-5">{s.dateUtc}</td><td className="px-3 py-2 font-bold">{s.flight}</td>
                  <td className="px-3 py-2">{s.from}</td><td className="px-3 py-2">{s.to}</td>
                  <td className="px-3 py-2">{s.offUtc}</td><td className="px-3 py-2">{s.onUtc}</td>
                  <td className="px-3 py-2 font-bold">{blockTime(s.blockMin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
