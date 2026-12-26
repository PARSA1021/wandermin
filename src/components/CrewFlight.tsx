"use client";
import { useState } from "react";
import { getCity } from "@/data";
import { PHASES, phaseAt, phaseStarts, seatbeltOn } from "@/features/crew/duty";
import { blockTime } from "@/features/crew/logbook";
import type { LegPass } from "@/features/tickets/passes";
import { buildBoardingPass } from "@/features/tickets/boarding-pass-content";
import { hoursAhead, localClock } from "@/features/travel/localTime";
import { useI18n } from "@/i18n/react";
import { buzz } from "./session";

/** In flight: which phase you are in, the call that goes with it, the seat-belt sign, and UTC. Stays lit while the rest dims. */
export function PhasePanel({ elapsedMs, plannedMs, now, landsAt }: { elapsedMs: number; plannedMs: number; now: number; landsAt: number }) {
  const { t } = useI18n();
  const phase = phaseAt(elapsedMs, plannedMs), at = PHASES.indexOf(phase), starts = phaseStarts(plannedMs), belt = seatbeltOn(phase);
  const width = (i: number) => (PHASES[i + 1] ? starts[PHASES[i + 1]!] : plannedMs) - starts[PHASES[i]!];
  return (
    <div className="w-full rounded-2xl bg-[#16233f] px-4 py-3 text-left text-[#f3ead3]" data-phase={phase}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold">{t(`crew.phase.${phase}`)}</p>
        <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-bold ${belt ? "border-[#e3c27a] text-[#e3c27a]" : "border-white/25 opacity-55"}`} data-belt={belt ? "on" : "off"}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M2 12h6M16 12h6" /><rect x="8" y="8" width="8" height="8" rx="1.5" /></svg>{t(belt ? "crew.beltOn" : "crew.beltOff")}
        </span>
      </div>
      <p className="mt-1 text-xs opacity-80" role="status">{t(`crew.call.${phase}`)}</p>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {PHASES.map((p, i) => (
          <span key={p} className="h-1.5 overflow-hidden rounded-full bg-white/20" style={{ flexGrow: Math.max(width(i), plannedMs * 0.06), flexBasis: 0 }}>
            <span className="block h-full bg-[#e3c27a]" style={{ width: `${i < at ? 100 : i > at ? 0 : Math.min(100, ((elapsedMs - starts[p]) / Math.max(1, width(i))) * 100)}%` }} />
          </span>
        ))}
      </div>
      <p className="mt-2 flex justify-between font-mono text-[11px] tabular"><span data-panel-zulu="">{localClock(now, "UTC")}Z</span><span>STA {localClock(landsAt, "UTC")}Z</span></p>
    </div>
  );
}

const CHECKS = ["phone", "galley", "task"] as const;
/** A thirty-second briefing before departure. Optional: it never holds the flight. */
export function Briefing({ hasTask }: { hasTask: boolean }) {
  const { t } = useI18n();
  const [done, setDone] = useState<Record<string, boolean>>({});
  const on = (c: (typeof CHECKS)[number]) => (c === "task" ? hasTask : !!done[c]);
  const n = CHECKS.filter(on).length;
  return (
    <fieldset className="rounded-2xl border border-line bg-card px-4 py-3" data-briefing="">
      <legend className="sr-only">{t("crew.briefing")}</legend>
      <div className="flex items-baseline justify-between text-sm"><span className="font-bold" aria-hidden="true">{t("crew.briefing")}</span><span className={`text-xs font-bold tabular ${n === CHECKS.length ? "text-ok" : "text-ink-soft"}`}>{n === CHECKS.length ? "CABIN READY" : `${n}/${CHECKS.length}`}</span></div>
      <ul className="mt-1">
        {CHECKS.map((c) => (
          <li key={c}>
            <label className={`flex min-h-10 items-center gap-3 text-sm ${c === "task" ? "" : "cursor-pointer"}`}>
              <input type="checkbox" checked={on(c)} disabled={c === "task"} onChange={(e) => { buzz(6); setDone((d) => ({ ...d, [c]: e.target.checked })); }} className="h-5 w-5 accent-[var(--color-accent)]" />
              <span className={on(c) ? "text-ink-soft" : ""}>{t(`crew.check.${c}`)}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/** After landing: the sector report, and the layover — what time it is here and how far from home base. */
export function SectorReport({ pass, baseId, now }: { pass: LegPass; baseId: string; now: number }) {
  const { t, name } = useI18n();
  const p = buildBoardingPass({ ...pass, seatPref: "crew" }), city = getCity(pass.toId), base = getCity(baseId);
  const h = hoursAhead(city.tz, base.tz, now), diff = `${h > 0 ? "+" : h < 0 ? "−" : "±"}${Math.abs(h)}h`;
  const rows: [string, string][] = [["FLT", p.flight], ["SECTOR", `${p.from.code}–${p.to.code}`], ["OFF", p.boarding], ["ON", p.arrived ?? "—"], ["BLOCK", blockTime(pass.minutesFlown)], [`${t("crew.base")} ${base.code}`, diff]];
  return (
    <section className="mt-4 rounded-2xl bg-[#16233f] px-4 py-3 text-[#f3ead3] wideland:col-start-1" data-sector-report="" aria-label={t("crew.report")}>
      <h3 className="text-sm font-bold">{t("crew.report")}</h3>
      <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-2.5">
        {rows.map(([k, v]) => <div key={k}><dt className="text-[11px] opacity-70">{k}</dt><dd className="font-mono text-sm font-bold tabular">{v}</dd></div>)}
      </dl>
      <p className="mt-3 border-t border-white/15 pt-2.5 text-xs">{t("crew.layoverLine", { city: name(city.name), time: localClock(now, city.tz) })}</p>
    </section>
  );
}
