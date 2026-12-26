"use client";
import { useEffect, useState } from "react";
import { getCity, getCountry } from "@/data";
import type { PostcardJob } from "@/features/art/jobs";
import { lightAt } from "@/features/postcards/styles";
import type { Arrival } from "@/features/travel/journey";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { BottomSheet } from "./BottomSheet";
import { CardStylePicker } from "./CardStylePicker";
import { LandingLog } from "./LandingLog";
import { CardText, FlipCard } from "./MailCard";
import { SendCard, SendIcon } from "./SendCard";
import { shareOrSave } from "./artClient";
import { buzz } from "./session";
import { toast } from "./toast";

/** The postcard is dated in the city's own local time — the day you'd write on it there. */
export const postcardJob = (a: Arrival, timeZone: string): PostcardJob => ({
  kind: "postcard", cityId: a.cityId, fromId: a.fromId, arrivedAt: a.arrivedAt, focusMinutesAtArrival: a.focusMinutesAtArrival, timeZone: getCity(a.cityId).tz ?? timeZone,
  light: lightAt(a.arrivedAt, getCity(a.cityId).tz ?? timeZone), style: a.cardStyle, foil: a.nonstop,
});

/** Share through the system share sheet (or save) — one button used everywhere a postcard appears. */
export function ShareButton({ job, className = "", label }: { job: PostcardJob; className?: string; label?: string }) {
  const { t, name } = useI18n();
  const [busy, setBusy] = useState(false);
  const city = getCity(job.cityId);
  return (
    <button disabled={busy} onClick={async () => {
      setBusy(true); buzz(10);
      try { const r = await shareOrSave(job, `airmind-${job.cityId}`, t("postcard.shareText", { city: name(city.name) })); if (r === "saved") toast(t("ui.imageSaved")); } catch { toast(t("ui.imageFailed"), { tone: "error" }); } finally { setBusy(false); }
    }} className={`tap flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-ink px-4 font-semibold disabled:opacity-50 ${className}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
      {label ?? t("postcard.share")}
    </button>
  );
}

/** Full-size postcard with front/back 3D flip (vintage Air Mail back + flight To-Do memory). */
export function PostcardViewer({ arrival, onClose }: { arrival: Arrival | null; onClose: () => void }) {
  const { state, timeZone } = useApp();
  const { t, name, date } = useI18n();
  const [flipped, setFlipped] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => { setFlipped(false); setSending(false); }, [arrival?.cityId, arrival?.arrivedAt]);

  if (!arrival) return <BottomSheet open={false} onClose={onClose} labelledBy="pc-view-title">{null}</BottomSheet>;
  const city = getCity(arrival.cityId);
  const country = getCountry(city.countryCode);
  const session = state.ledger.find((s) => s.id === arrival.sessionId);
  const special = !session?.nonstop && !!session && session.kmPerMinute <= 20;

  const card = { cityId: arrival.cityId, fromId: arrival.fromId, arrivedAt: arrival.arrivedAt, focusMinutes: arrival.focusMinutesAtArrival, style: session?.cardStyle, foil: session?.nonstop };
  const log = session?.log?.trim();
  const footerTags = [
    state.settings.seatPref === "crew" ? "CREW" : "",
    session?.nonstop ? "NONSTOP" : "",
    session && session.kmPerMinute <= 20 ? "JETLINER" : "",
  ].filter(Boolean).join(" · ");
  const cardBlock = (
    <FlipCard card={card} flipped={flipped} special={special} footer={footerTags}>
      {log || session?.note ? (
        <>
          <p className="text-[10px] font-bold text-[#5f5b66]">{log ? t("log.onCard") : t("postcard.flightNote")}</p>
          <div className="mt-1"><CardText text={log || `${session?.noteDone ? "✓ " : ""}${session?.note}`} /></div>
        </>
      ) : <p className="text-xs italic text-[#5f5b66]">{t("postcard.backGreeting", { city: name(city.name) })}</p>}
    </FlipCard>
  );

  if (sending) return <BottomSheet open onClose={onClose} labelledBy="send-title" wide><SendCard card={card} log={log} onBack={() => setSending(false)} /></BottomSheet>;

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
          {session && <LandingLog key={session.id} sessionId={session.id} className="mt-4" />}
          {session && <CardStylePicker sessionId={session.id} job={postcardJob({ ...arrival, cardStyle: session.cardStyle }, timeZone)} className="mt-4" />}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse wideland:flex-col">
            <button type="button" data-send-open="" onClick={() => { buzz(10); setSending(true); }} className="tap cta flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-paper"><SendIcon />{t("mail.send")}</button>
            <button onClick={onClose} className="tap min-h-12 flex-1 rounded-xl bg-ink px-5 font-semibold text-paper">{t("common.close")}</button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
