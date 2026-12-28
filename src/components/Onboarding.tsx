"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DEPARTURE_CITIES, getCity } from "@/data";
import { SPEED_RATES } from "@/config/travel";
import { legRate, paceOf, pathMinutes } from "@/features/travel/time";
import { suggestNext } from "@/features/travel/graph";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { LOCALE_LABELS, SUPPORTED_LOCALES, type Locale } from "@/i18n";
import { FlipCard, Handwriting } from "./MailCard";
import { ceilMinutes } from "@/features/focus/timer";
import { buzz, startSession } from "./session";
import { cabin } from "./cabin";
import { secretTap } from "./PaperPlanes";
import { Notice } from "./Notice";
import { ReplyBanner } from "./ReplyBanner";

/** Best guess at the nearest departure city from the device time zone. */
export function guessDeparture(timeZone: string): string {
  if (timeZone === "Asia/Tokyo") return "tokyo";
  if (timeZone.startsWith("America/")) return "new-york";
  if (timeZone === "Europe/London" || timeZone === "Europe/Dublin" || timeZone === "Europe/Lisbon") return "london";
  if (timeZone.startsWith("Europe/") || timeZone.startsWith("Africa/")) return "paris";
  return "seoul";
}

function Step({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
      </span>
      <span><b className="block text-sm">{title}</b><span className="text-xs text-ink-soft">{body}</span></span>
    </li>
  );
}

/** Compact guide reused by the "?" help sheet. */
export function IntroContent() {
  const { t } = useI18n();
  const { state } = useApp();
  const km = SPEED_RATES[state.settings.speedMode];
  return (
    <div className="wideland:grid wideland:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] wideland:items-center wideland:gap-6">
      <img src="/samples/welcome-tokyo.png" alt={t("welcome.sampleAlt")} width={720} height={492}
        className="rise pixelated block aspect-[240/164] w-full rounded-lg shadow-lg" />
      <ul className="mt-5 grid gap-3.5 wideland:mt-0">
        <Step icon={<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9.5 2.5h5" /></>} title={t("welcome.how1Title")} body={t("welcome.how1", { km })} />
        <Step icon={<path d="M2 16l20-7-3 9-6-3-3 4-1-5z" />} title={t("welcome.how2Title")} body={t("welcome.how2")} />
        <Step icon={<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 15l5-4 4 3 3-2 6 4" /></>} title={t("welcome.how3Title")} body={t("welcome.how3")} />
      </ul>
    </div>
  );
}

/**
 * First-run Start Screen: 1 crisp, memorable screen where the user sees their live
 * boarding pass & postcard preview right away and can take off in a single tap.
 */
export function Onboarding() {
  const { state, dispatch, timeZone } = useApp();
  const { t, name, locale } = useI18n();
  const router = useRouter();
  const detectedFrom = useMemo(() => guessDeparture(timeZone), [timeZone]);
  const [from, setFrom] = useState(detectedFrom);
  const allDirect = useMemo(() => suggestNext(from, new Set([from]), 99), [from]);
  const [showAll, setShowAll] = useState(false);
  const [toPick, setToPick] = useState<string | null>(null);

  const suggestions = showAll || (toPick && allDirect.findIndex((s) => s.cityId === toPick) >= 3)
    ? allDirect
    : allDirect.slice(0, 3);
  const to = toPick && allDirect.some((s) => s.cityId === toPick) ? toPick : allDirect[0]?.cityId ?? "";
  const leg = allDirect.find((s) => s.cityId === to);
  const pace = paceOf(state.settings.speedMode);
  const minutes = state.settings.defaultMinutes;
  const flightMs = leg ? Math.ceil((leg.km / legRate(from, to, pace)) * 60) * 1000 : 0;
  const landsFirst = leg !== undefined && flightMs < minutes * 60_000;
  const firstLabelTime = landsFirst ? t("timer.duration", { count: ceilMinutes(flightMs) }) : t("timer.duration", { count: minutes });

  const [opened] = useState(() => Date.now());
  const arrivesAt = opened + flightMs;
  const commitPlan = () => {
    dispatch({ type: "choose-departure", departureId: from });
    dispatch({ type: "set-destination", cityId: to });
  };

  const crew = state.settings.seatPref === "crew";
  // the whole idea in one gesture: a city's picture turns over and the line you wrote is on the back
  const [turned, setTurned] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setTurned(true), 2400); return () => window.clearTimeout(id); }, []);
  const choose = (id: string) => { buzz(8); setToPick(id); setTurned(false); };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-2rem)] max-w-xl flex-col gap-5 wideland:max-w-5xl short:min-h-0">
      <header className="flex items-center justify-between gap-3">
        <div className="flex select-none items-center gap-2" onClick={secretTap}>
          <img src="/icons/icon-192.png" alt="" width={32} height={32} className="pixelated h-8 w-8 rounded-lg" />
          <span className="text-sm font-black tracking-[0.18em]">AIRMIND</span>
        </div>
        <select aria-label={t("onboarding.language")} value={locale} onChange={(e) => dispatch({ type: "settings", patch: { locale: e.target.value as Locale } })} className="min-h-11 rounded-xl border border-line bg-card px-3 text-sm font-semibold">
          {SUPPORTED_LOCALES.map((l) => <option key={l} value={l}>{LOCALE_LABELS[l]}</option>)}
        </select>
      </header>

      <div className="empty:hidden"><Notice /><ReplyBanner /></div>

      <div className="flex flex-1 flex-col gap-5 wideland:grid wideland:grid-cols-[1fr_1.05fr] wideland:items-center wideland:gap-12 short:gap-6">
        {/* the thing you get */}
        <div className="wideland:order-2">
          {leg && (
            <button type="button" data-welcome-card="" onClick={() => { buzz(8); setTurned((v) => !v); }} aria-label={t("welcome.flip")} className="block w-full rounded-lg text-left">
              <FlipCard card={{ cityId: to, fromId: from, arrivedAt: arrivesAt, focusMinutes: ceilMinutes(flightMs) }} flipped={turned}><Handwriting message={t("welcome.sample")} name="" /></FlipCard>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <h1 className="break-keep text-3xl font-bold tracking-tight wideland:not-short:text-[2.75rem] wideland:not-short:leading-[1.15] short:text-2xl">{t("app.slogan").replace(/[.。]$/, "")}</h1>
            <p className="mt-2 max-w-prose break-keep text-base leading-relaxed text-ink-soft">{t("welcome.lead")}</p>
          </div>

          <fieldset>
            <legend className="mb-2 flex w-full items-center justify-between gap-2 font-bold">{t("welcome.pick")}
              <label className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink-soft">{t("welcome.departs")}
                <select value={from} aria-label={t("welcome.fromTitle")} onChange={(e) => { setFrom(e.target.value); setToPick(null); setShowAll(false); setTurned(false); }} className="min-h-11 rounded-xl border border-line bg-card px-2 text-ink">
                  {DEPARTURE_CITIES.map((c) => <option key={c.id} value={c.id}>{name(c.name)}</option>)}
                </select>
              </label>
            </legend>
            <ul role="radiogroup" aria-label={t("welcome.toTitle", { city: name(getCity(from).name) })} className={`grid grid-cols-3 gap-2 ${showAll ? "max-h-64 overflow-y-auto" : ""}`}>
              {suggestions.map((s) => {
                const on = s.cityId === to;
                return (
                  <li key={s.cityId}>
                    <button type="button" role="radio" aria-checked={on} onClick={() => choose(s.cityId)}
                      className={`tap flex min-h-16 w-full flex-col items-center justify-center rounded-2xl border px-1 text-center ${on ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink"}`}>
                      <span className="max-w-full truncate font-bold">{name(getCity(s.cityId).name)}</span>
                      <span className={`text-xs tabular ${on ? "text-paper/80" : "text-ink-soft"}`}>{t("timer.duration", { count: pathMinutes([from, s.cityId], pace) })}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!showAll && allDirect.length > 3 && <button type="button" onClick={() => setShowAll(true)} className="tap mt-1 min-h-11 text-sm font-semibold text-ink-soft underline underline-offset-4">{t("welcome.moreFlights", { n: allDirect.length - 3 })}</button>}
          </fieldset>

          <div className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-paper via-paper to-paper/0 px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 wideland:not-short:static wideland:not-short:mx-0 wideland:not-short:bg-none wideland:not-short:p-0">
            <button type="button" onClick={() => {
              buzz(20);
              if (state.settings.cabinSound) cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
              commitPlan();
              startSession(dispatch, state.settings, { minutes, activity: state.settings.activity, customActivity: state.settings.activity === "custom" ? state.settings.customActivity || undefined : undefined });
              router.push("/focus");
            }} data-magnetic="" className="tap cta flex min-h-15 w-full items-center justify-center rounded-2xl bg-accent px-5 text-lg font-bold text-paper">
              {t("welcome.boardTime", { time: firstLabelTime })}
            </button>
            <p className="mt-2 text-center text-xs text-ink-soft wideland:text-left short:hidden">{t("welcome.private")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 text-sm font-semibold text-ink-soft">
            <button type="button" onClick={() => { buzz(8); commitPlan(); window.scrollTo({ top: 0 }); }} className="tap min-h-11 underline underline-offset-4">{t("welcome.later")}</button>
            <Link href="/why" className="tap flex min-h-11 items-center underline underline-offset-4">{t("why.link")}</Link>
            <button type="button" role="switch" aria-checked={crew} data-crew-start="" onClick={() => { buzz(8); dispatch({ type: "settings", patch: { seatPref: crew ? "window" : "crew" } }); }} className="tap inline-flex min-h-11 items-center gap-2">
              <span aria-hidden="true" className={`flex h-5 w-9 items-center rounded-full p-0.5 ${crew ? "justify-end bg-accent" : "justify-start bg-line"}`}><span className="h-4 w-4 rounded-full bg-card shadow" /></span>{t("crew.startAsCrew")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
