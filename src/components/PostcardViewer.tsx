"use client";
import { useEffect, useState } from "react";
import { getCity, getCountry } from "@/data";
import type { PostcardJob } from "@/features/art/jobs";
import type { Arrival } from "@/features/travel/journey";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { BottomSheet } from "./BottomSheet";
import { Stamp, fmtDate } from "./Passport";
import { shareOrSave } from "./artClient";
import { buzz } from "./session";

/** The postcard is dated in the city's own local time — the day you'd write on it there. */
export const postcardJob = (a: Arrival, timeZone: string): PostcardJob => ({
  kind: "postcard", cityId: a.cityId, fromId: a.fromId, arrivedAt: a.arrivedAt, focusMinutesAtArrival: a.focusMinutesAtArrival, timeZone: getCity(a.cityId).tz ?? timeZone,
});

/** Share through the system share sheet (or save) — one button used everywhere a postcard appears. */
export function ShareButton({ job, className = "" }: { job: PostcardJob; className?: string }) {
  const { t, name } = useI18n();
  const [busy, setBusy] = useState(false);
  const city = getCity(job.cityId);
  return (
    <button disabled={busy} onClick={async () => {
      setBusy(true); buzz(10);
      try { await shareOrSave(job, `airmind-${job.cityId}`, t("postcard.shareText", { city: name(city.name) })); } finally { setBusy(false); }
    }} className={`tap flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-ink px-4 font-semibold disabled:opacity-50 ${className}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
      {t("postcard.share")}
    </button>
  );
}

/** Full-size postcard with front/back 3D flip (vintage Air Mail back + flight To-Do memory). */
export function PostcardViewer({ arrival, timeZone, onClose }: { arrival: Arrival | null; timeZone: string; onClose: () => void }) {
  const { state } = useApp();
  const { t, name, date, fmt } = useI18n();
  const [flipped, setFlipped] = useState(false);
  useEffect(() => { setFlipped(false); }, [arrival?.cityId, arrival?.arrivedAt]);

  if (!arrival) return <BottomSheet open={false} onClose={onClose} labelledBy="pc-view-title">{null}</BottomSheet>;
  const city = getCity(arrival.cityId);
  const from = getCity(arrival.fromId);
  const country = getCountry(city.countryCode);
  const job = postcardJob(arrival, timeZone);
  const session = state.ledger.find((s) => s.id === arrival.sessionId);
  const special = !!session?.nonstop || (session ? session.kmPerMinute <= 20 : false);

  const cardBlock = (
    <div className="pc-stage">
      <div className={`pc-card ${flipped ? "is-flipped" : ""}`}>
        {/* Front */}
        <div className={`pc-face ${special ? "airmail-frame shadow-xl" : ""}`}>
          <ArtImage eager job={job} alt={`${name(city.name)} postcard`} className="rounded-lg shadow-lg" />
        </div>
        {/* Back: vintage airmail postcard */}
        <div className="pc-face pc-back flex flex-col justify-between overflow-hidden rounded-lg border border-[#d6c39b] bg-[#efe3c6] p-3 text-[#283152] shadow-lg sm:p-4">
          <div className="flex items-center justify-between border-b border-[#d3c29e] pb-1.5 text-[10px] font-black tracking-[0.22em]">
            <span>PAR AVION · AIR MAIL</span>
            <span className="text-[#b83a2b]">{from.code} → {city.code}</span>
          </div>
          <div className="grid flex-1 grid-cols-[1.2fr_1fr] gap-3 py-2.5 text-left">
            <div className="flex flex-col justify-between border-r border-dashed border-[#c9b88e] pr-3 text-xs">
              <div>
                <p className="font-mono text-[10px] font-bold text-[#6f6b74]">{date(arrival.arrivedAt, city.tz, { dateStyle: "medium" })}</p>
                <p className="mt-1 font-bold">{name(city.name)}, {name(country.name)}</p>
                <p className="mt-1 text-[11px] text-[#5f5b66] tabular">{fmt(Math.round(arrival.legKm))} km · {t("arrival.reached", { minutes: Math.round(arrival.focusMinutesAtArrival) })}</p>
              </div>
              {session?.note ? (
                <div className="mt-2 rounded-md border border-[#d3c29e] bg-[#fbf6ea] p-2 text-[11px]">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6f6b74]">{t("postcard.flightNote")}</span>
                  <span className="font-semibold text-[#283152]">{session.noteDone ? "✓ " : ""}{session.note}</span>
                </div>
              ) : (
                <p className="text-[11px] italic text-[#6f6b74]">{t("postcard.backGreeting", { city: name(city.name) })}</p>
              )}
            </div>
            <div className="flex flex-col items-end justify-between pl-1">
              <div className="flex items-center gap-1">
                <Stamp size={44} info={{ code: country.code, label: country.postcardLabel, date: fmtDate(arrival.arrivedAt, city.tz), kind: "arrival" }} />
              </div>
              <div className="w-full space-y-2 pb-1">
                <div className="border-b border-[#c9b88e] pb-0.5 text-[10px] font-mono text-[#5f5b66]">{city.code} · {name(city.landmark.name)}</div>
                <div className="border-b border-[#c9b88e]" />
                <div className="border-b border-[#c9b88e]" />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono text-[#6f6b74]">
            <span>AIRMIND AIR</span>
            <span>{state.settings.seatPref === "crew" ? "CREW" : ""}{session?.nonstop ? " · NONSTOP" : ""}{session && session.kmPerMinute <= 20 ? " · JETLINER" : ""}</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <BottomSheet open onClose={onClose} labelledBy="pc-view-title" wide>
      <div className="px-5 pb-6 pt-2 sm:p-6 wideland:grid wideland:grid-cols-[3fr_2fr] wideland:items-center wideland:gap-x-6 short:p-4">
        <div className="hidden wideland:col-start-1 wideland:row-span-4 wideland:row-start-1 wideland:block">
          {cardBlock}
        </div>
        <div className="wideland:col-start-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="pc-view-title" className="text-xl font-bold">{name(city.name)} <span className="text-base font-normal text-ink-soft">· {name(country.name)}</span></h2>
            {session?.nonstop && <span className="rounded-full bg-[#f6e7b8] px-2 py-0.5 text-[10px] font-bold text-[#6b5210]">✦ {t("flight.nonstop")}</span>}
          </div>
          <p className="mt-1 text-sm text-ink-soft">{date(arrival.arrivedAt, undefined, { dateStyle: "long" })} · {t("arrival.reached", { minutes: Math.round(arrival.focusMinutesAtArrival) })}</p>
          <div className="mt-4 wideland:hidden">{cardBlock}</div>
          <p className="mt-3 text-sm"><span className="text-ink-soft">{t("arrival.landmark")}</span> · <b>{name(city.landmark.name)}</b></p>
          <button type="button" onClick={() => { buzz(8); setFlipped((f) => !f); }}
            className="tap mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 text-xs font-semibold text-ink">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
            {flipped ? t("postcard.showFront") : t("postcard.showBack")}
          </button>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse wideland:flex-col">
            <ShareButton job={job} className="flex-1" />
            <button onClick={onClose} className="tap min-h-12 flex-1 rounded-xl bg-ink px-5 font-semibold text-paper">{t("common.close")}</button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
