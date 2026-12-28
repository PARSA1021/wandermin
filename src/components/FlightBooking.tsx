"use client";
import { useId, useState } from "react";
import { bookingIcs, googleCalendarUrl, type Repeat } from "@/features/habit/booking";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { siteOrigin } from "@/lib/origin";
import { saveFile } from "./artClient";
import { buzz } from "./session";

/** Book the next focus flight in the phone's calendar: it does the reminding, no account and no server. */
export function FlightBooking({ className = "" }: { className?: string }) {
  const { state, timeZone } = useApp();
  const { t } = useI18n();
  const id = useId();
  const [time, setTime] = useState("21:00");
  const [repeat, setRepeat] = useState<Repeat>("weekdays");
  const booking = { time, repeat, minutes: state.settings.defaultMinutes };
  const info = () => ({ title: t("booking.event", { minutes: booking.minutes }), url: `${siteOrigin()}/focus`, now: Date.now() });
  const ok = /^\d\d:\d\d$/.test(time);
  const add = () => { buzz(12); saveFile(new File([bookingIcs(booking, info())], "airmind-flight.ics", { type: "text/calendar" })); };
  const google = () => { buzz(12); window.open(googleCalendarUrl(booking, { ...info(), timeZone }), "_blank", "noopener"); };
  return (
    <section aria-labelledby={`${id}-t`} className={`rounded-2xl border border-line bg-card p-4 ${className}`} data-booking="">
      <h3 id={`${id}-t`} className="font-bold">{t("booking.title")}</h3>
      <p className="mt-0.5 text-sm text-ink-soft">{t("booking.body")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input type="time" aria-label={t("booking.time")} value={time} onChange={(e) => setTime(e.target.value)} className="min-h-11 rounded-xl border border-line bg-paper px-3 font-semibold tabular" />
        <div role="radiogroup" aria-label={t("booking.repeat")} className="flex flex-1 gap-1 rounded-xl border border-line bg-paper p-1">
          {(["once", "weekdays", "daily"] as const).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={repeat === r} data-repeat={r} onClick={() => { buzz(6); setRepeat(r); }}
              className={`tap min-h-9 flex-1 whitespace-nowrap rounded-lg px-2 text-sm font-semibold ${repeat === r ? "bg-ink text-paper" : "text-ink-soft"}`}>{t(`booking.${r}`)}</button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={!ok} onClick={add} data-book-ics="" className="tap min-h-11 flex-1 whitespace-nowrap rounded-xl border border-ink px-3 text-sm font-semibold disabled:opacity-40">{t("booking.add")}</button>
        <button type="button" disabled={!ok} onClick={google} data-book-google="" className="tap min-h-11 flex-1 whitespace-nowrap rounded-xl border border-ink px-3 text-sm font-semibold disabled:opacity-40">{t("booking.google")}</button>
      </div>
    </section>
  );
}
