"use client";
import Link from "next/link";
import { getCity } from "@/data";
import { rateOf } from "@/config/travel";
import { roster } from "@/features/crew/duty";
import { blockTime, crewLog } from "@/features/crew/logbook";
import { legPasses } from "@/features/tickets/passes";
import { localClock } from "@/features/travel/localTime";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";

/** Three clocks, as on a crew watch: home base, UTC, and where you are heading (or laying over). */
export function CrewClocks({ now }: { now: number }) {
  const { state, journey } = useApp();
  const { t, name } = useI18n();
  if (!state.plan || !journey) return null;
  const base = getCity(state.plan.departureId), there = getCity(journey.currentLeg?.toId ?? journey.lastCityId);
  const clocks: [string, string, string][] = [
    [t("crew.base"), base.code, localClock(now, base.tz)],
    ["UTC", "ZULU", `${localClock(now, "UTC")}Z`],
    [journey.currentLeg ? t("crew.dest") : t("crew.layoverAt"), there.code, localClock(now, there.tz)],
  ];
  return (
    <dl className="grid grid-cols-3 divide-x divide-white/15 text-center" data-crew-clocks="">
      {clocks.map(([label, code, time], i) => (
        <div key={i} className="px-1 py-3" aria-label={i === 2 ? `${name(there.name)} ${time}` : undefined}>
          <dt className="text-[11px] opacity-75">{label} <span className="font-mono">{label === code ? "" : code}</span></dt>
          <dd className="mt-0.5 font-mono text-xl font-bold tabular sm:text-2xl">{time}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Crew mode's home: clocks, the sectors ahead with STD / STA, and today's and this month's block time. */
export function CrewDuty({ now }: { now: number }) {
  const { state, journey, timeZone } = useApp();
  const { t, name } = useI18n();
  if (!state.plan || !journey) return null;
  const sectors = roster(state.plan, journey, now, rateOf(state.settings.speedMode));
  const log = crewLog(legPasses(state.plan, state.ledger, timeZone, "crew"), state.ledger, now);
  const day = new Date(now).toDateString();
  const today = state.ledger.filter((s) => new Date(s.completedAt).toDateString() === day).reduce((m, s) => m + s.focusedMs / 60_000, 0);
  return (
    <section aria-labelledby="duty-title" className="overflow-hidden rounded-3xl bg-[#16233f] text-[#f3ead3]" data-crew-duty="">
      <div className="flex items-baseline justify-between gap-3 border-b border-white/15 px-4 py-3 sm:px-6">
        <h2 id="duty-title" className="text-sm font-bold">{t("crew.dutyTitle")}</h2>
        <Link href="/journal#crew-log" className="tap text-xs font-semibold text-[#e3c27a] underline underline-offset-4">{t("crew.openLog")}</Link>
      </div>
      <CrewClocks now={now} />
      {sectors.length > 0 && (
        <table className="w-full border-t border-white/15 text-left text-sm tabular">
          <thead className="text-[11px] opacity-70"><tr><th scope="col" className="py-2 pl-4 font-normal sm:pl-6">FLT</th><th scope="col" className="py-2 font-normal">SECTOR</th><th scope="col" className="py-2 font-normal">STD</th><th scope="col" className="py-2 font-normal">STA</th><th scope="col" className="py-2 pr-4 text-right font-normal sm:pr-6">BLOCK</th></tr></thead>
          <tbody>
            {sectors.map((s, i) => (
              <tr key={i} className={`border-t border-white/10 ${i ? "opacity-70" : "font-bold"}`}>
                <td className="py-2.5 pl-4 font-mono text-xs sm:pl-6">{s.flight}</td>
                <td className="py-2.5"><span className="font-mono">{getCity(s.fromId).code}–{getCity(s.toId).code}</span><span className="sr-only"> {name(getCity(s.toId).name)}</span></td>
                <td className="py-2.5 font-mono text-xs">{localClock(s.std, "UTC")}Z</td><td className="py-2.5 font-mono text-xs">{localClock(s.sta, "UTC")}Z</td>
                <td className="py-2.5 pr-4 text-right font-mono sm:pr-6">{blockTime(s.blockMin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="flex flex-wrap gap-x-5 gap-y-1 border-t border-white/15 px-4 py-3 text-xs sm:px-6">
        <span>{t("crew.today")} <b className="font-mono">{blockTime(today)}</b></span>
        <span>{t("crew.monthBlock")} <b className="font-mono">{blockTime(log.monthBlockMin)}</b></span>
        <span>{t("crew.monthSectors")} <b className="font-mono">{log.monthSectors}</b></span>
      </p>
    </section>
  );
}
