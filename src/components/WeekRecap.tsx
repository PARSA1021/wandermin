"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getCity, getCountry } from "@/data";
import { weekRange, weekRecap, type Recap } from "@/features/habit/recap";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { BottomSheet } from "./BottomSheet";
import { FlightBooking } from "./FlightBooking";
import { postcardJob } from "./PostcardViewer";
import { canShareImages, saveFile, shareFile } from "./artClient";
import { recapPng } from "./recapImage";
import { buzz } from "./session";
import { toast } from "./toast";

/** The recap for a week, with its words worked out: used by the Home card, the log and the sheet. */
export function useRecap(now: number, back: number) {
  const { state, journey } = useApp();
  const { t, name, date } = useI18n();
  const week = weekRange(now, back), r = weekRecap(state.ledger, journey?.arrivals ?? [], week.from, week.to);
  const cities = [...new Set(r.arrivals.map((a) => a.cityId))];
  const when = t(back ? "recap.lastWeek" : "recap.thisWeek");
  const title = cities.length ? t("recap.cities", { when, n: cities.length }) : t("recap.minutes", { when, minutes: r.minutes });
  const fmtDay = (ms: number) => date(ms, undefined, { month: "short", day: "numeric" });
  return { ...r, week, cities, title, period: `${fmtDay(week.from)} – ${fmtDay(week.to - 1)}`, names: cities.slice(0, 3).map((id) => name(getCity(id).name)).join(" · ") };
}

/** A week in one row, opening its recap. */
export function RecapCard({ now, back, onOpen }: { now: number; back: number; onOpen: () => void }) {
  const { timeZone } = useApp();
  const { t } = useI18n();
  const r = useRecap(now, back);
  return (
    <button type="button" onClick={() => { buzz(10); onOpen(); }} data-recap-card="" className="tap flex w-full items-center gap-4 rounded-2xl border border-line bg-card p-4 text-left">
      {r.arrivals.length > 0 && (
        <span className="relative block h-16 w-24 shrink-0" aria-hidden="true">
          {r.arrivals.slice(-3).map((a, i, all) => <span key={a.legIndex} className="absolute left-0 top-1 block w-20 rounded shadow" style={{ transform: `translateX(${i * 8}px) rotate(${(i - (all.length - 1) / 2) * 7}deg)` }}><ArtImage job={postcardJob(a, timeZone)} alt="" /></span>)}
        </span>
      )}
      <span className="min-w-0 flex-1"><span className="block font-bold [word-break:keep-all]">{r.title}</span><span className="mt-0.5 block text-sm text-ink-soft">{r.names || t("recap.stats", { flights: r.flights, minutes: r.minutes })}</span></span>
      <span aria-hidden="true" className="text-ink-soft">›</span>
    </button>
  );
}

export function RecapSheet({ open, back, now, onClose }: { open: boolean; back: number; now: number; onClose: () => void }) {
  return <BottomSheet open={open} onClose={onClose} labelledBy="recap-title" wide>{open && <RecapBody back={back} now={now} onClose={onClose} />}</BottomSheet>;
}

function RecapBody({ back, now, onClose }: { back: number; now: number; onClose: () => void }) {
  const { timeZone } = useApp();
  const { t, name, date } = useI18n();
  const r: Recap & ReturnType<typeof useRecap> = useRecap(now, back);
  const [sharing, setSharing] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => setSharing(canShareImages()), []);
  const stats = t("recap.stats", { flights: r.flights, minutes: r.minutes });
  const keep = async (how: "save" | "share") => {
    setBusy(true); buzz(10);
    try {
      const file = await recapPng({ title: r.title, period: r.period, stats, cards: r.arrivals.slice(-4).map((a) => postcardJob(a, timeZone)), line: r.lines.at(-1)?.text });
      if (how === "save") { saveFile(file); toast(t("recap.saved")); } else await shareFile(file, r.title);
    } catch { toast(t("ui.imageFailed"), { tone: "error" }); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-5 px-5 pb-6 pt-2 sm:p-7" data-recap="">
      <header>
        <p className="text-sm text-ink-soft tabular">{r.period}</p>
        <h2 id="recap-title" className="mt-1 text-2xl font-bold [word-break:keep-all] sm:text-3xl">{r.title}</h2>
        <p className="mt-1 text-sm font-semibold tabular">{stats}{r.newCountries.length > 0 && ` · ${t("recap.newCountries", { names: r.newCountries.map((c) => name(getCountry(c).name)).join(", ") })}`}</p>
      </header>
      {r.arrivals.length > 0 && (
        <ul className={`grid gap-2.5 ${r.arrivals.length > 1 ? "grid-cols-2" : ""}`}>
          {r.arrivals.map((a) => <li key={a.legIndex}><ArtImage className="rounded-md shadow" job={postcardJob(a, timeZone)} alt={name(getCity(a.cityId).name)} /></li>)}
        </ul>
      )}
      {r.lines.length > 0 && (
        <section aria-labelledby="recap-lines">
          <h3 id="recap-lines" className="text-sm font-bold">{t("recap.wrote")}</h3>
          <ul className="mt-1 divide-y divide-line">
            {r.lines.map((l) => <li key={l.id} className="flex gap-3 py-2 text-sm"><span className="w-8 shrink-0 text-ink-soft">{date(l.at, undefined, { weekday: "short" })}</span><span className="min-w-0 break-words font-semibold">{l.text}</span></li>)}
          </ul>
        </section>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={busy} data-recap-save="" onClick={() => keep("save")} className="tap min-h-12 flex-1 rounded-xl border border-ink px-3 font-semibold disabled:opacity-50">{t("recap.save")}</button>
        {sharing && <button type="button" disabled={busy} onClick={() => keep("share")} className="tap min-h-12 flex-1 rounded-xl border border-ink px-3 font-semibold disabled:opacity-50">{t("keep.share")}</button>}
      </div>
      <FlightBooking />
      <Link href="/focus" onClick={onClose} className="tap cta flex min-h-14 items-center justify-center rounded-2xl bg-accent px-5 text-lg font-bold text-paper">{t(back ? "recap.first" : "recap.next")}</Link>
    </div>
  );
}
