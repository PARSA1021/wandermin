"use client";
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DEPARTURE_CITIES, getCity, getCountry } from "@/data";
import { rateOf } from "@/config/travel";
import { suggestNext } from "@/features/travel/graph";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { LOCALE_LABELS, SUPPORTED_LOCALES } from "@/i18n";
import { ArtImage } from "./ArtImage";
import { ceilMinutes } from "@/features/focus/timer";
import { buzz, startSession } from "./session";
import { cabin } from "./cabin";
import { secretTap } from "./PaperPlanes";
import { SlidingIndicator } from "./SlidingIndicator";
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
  const km = rateOf(state.settings.speedMode);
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
  const rate = rateOf(state.settings.speedMode);
  const minutes = state.settings.defaultMinutes;
  const flightMs = leg ? Math.ceil((leg.km / rate) * 60) * 1000 : 0;
  const landsFirst = leg !== undefined && flightMs < minutes * 60_000;
  const firstLabelTime = landsFirst ? t("timer.duration", { count: ceilMinutes(flightMs) }) : t("timer.duration", { count: minutes });

  const commitPlan = () => {
    dispatch({ type: "choose-departure", departureId: from });
    dispatch({ type: "set-destination", cityId: to });
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-2rem)] max-w-xl flex-col justify-between gap-5 py-2 wideland:max-w-4xl">
      {/* Brand header + instant language pills */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex select-none items-center gap-2" onClick={secretTap}>
          <img src="/icons/icon-192.png" alt="" width={32} height={32} className="pixelated h-8 w-8 rounded-lg" />
          <span className="text-sm font-black tracking-[0.22em] text-ink">AIRMIND</span>
        </div>
        <div role="group" aria-label={t("onboarding.language")} className="relative flex overflow-hidden rounded-full border border-line bg-card text-xs font-semibold">
          <SlidingIndicator className="bg-ink" />
          {SUPPORTED_LOCALES.map((l) => (
            <button key={l} lang={l} aria-pressed={locale === l} onClick={() => dispatch({ type: "settings", patch: { locale: l } })}
              className={`relative min-h-9 whitespace-nowrap px-2.5 ${locale === l ? "text-paper" : "text-ink-soft"}`}>{LOCALE_LABELS[l]}</button>
          ))}
        </div>
      </header>

      <div className="mb-1 empty:hidden"><Notice /><ReplyBanner /></div>

      {/* Hero headline + Boarding ticket preview */}
      <div className="flex flex-col gap-5 wideland:grid wideland:grid-cols-[1.05fr_1fr] wideland:items-center wideland:gap-7">
        <div className="flex flex-col gap-3">
          <div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t("app.slogan")}</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t("welcome.lead")} <Link href="/why" className="whitespace-nowrap font-semibold text-ink underline underline-offset-4">{t("why.link")}</Link></p>
          </div>
          <button type="button" role="switch" aria-checked={state.settings.seatPref === "crew"} data-crew-start="" onClick={() => { buzz(8); dispatch({ type: "settings", patch: { seatPref: state.settings.seatPref === "crew" ? "window" : "crew" } }); }}
            className="tap inline-flex min-h-10 items-center gap-2 self-start text-sm font-semibold text-ink-soft">
            <span aria-hidden="true" className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${state.settings.seatPref === "crew" ? "justify-end bg-accent" : "justify-start bg-line"}`}><span className="h-5 w-5 rounded-full bg-card shadow" /></span>{t("crew.startAsCrew")}
          </button>
          {leg && (
            <div data-tilt="" data-parallax="0.08"><ArtImage eager className="rise w-full" alt={`${name(getCity(from).name)} → ${name(getCity(to).name)}`}
              job={{ kind: "pass", input: { fromId: from, toId: to, boardedAt: Date.now(), minutesFlown: 0, kmPerMinute: rate, sessions: 0, timeZone, seatPref: state.settings.seatPref } }} /></div>
          )}
        </div>

        {/* Inline 1-screen flight selection (zero multi-page friction) */}
        <div className="flex flex-col gap-4 rounded-3xl border border-line bg-card p-4 sm:p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{t("settings.departure")}</p>
            <div role="radiogroup" aria-label={t("welcome.fromTitle")} className="mt-2 flex flex-wrap gap-1.5">
              {DEPARTURE_CITIES.map((c) => {
                const on = c.id === from;
                return (
                  <button key={c.id} type="button" role="radio" aria-checked={on}
                    onClick={() => { buzz(8); setFrom(c.id); setToPick(null); setShowAll(false); }}
                    className={`tap min-h-10 rounded-full border px-3 text-xs font-semibold transition-colors ${on ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:border-ink"}`}>
                    {name(c.name)} <span className="font-mono opacity-75">{c.code}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-line pt-3.5">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{t("home.nextDestination", { city: name(getCity(to).name) })}</p>
            <ul role="radiogroup" aria-label={t("welcome.toTitle", { city: name(getCity(from).name) })} className="mt-2 grid gap-1.5">
              {suggestions.map((s, i) => {
                const city = getCity(s.cityId);
                const on = s.cityId === to;
                const min = Math.ceil(s.km / rate);
                return (
                  <li key={s.cityId}>
                    <button type="button" role="radio" aria-checked={on} onClick={() => { buzz(8); setToPick(s.cityId); }}
                      className={`tap flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-left text-sm transition-colors ${on ? "border-accent bg-accent/10 font-bold text-ink" : "border-line bg-paper text-ink hover:border-ink"}`}>
                      <span className="truncate">
                        {name(city.name)} <span className="text-xs font-normal text-ink-soft">· {name(getCountry(city.countryCode).name)}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-xs tabular">
                        {i === 0 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">{t("welcome.shortest")}</span>}
                        <span className="font-semibold text-ink-soft">{t("timer.duration", { count: min })}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!showAll && allDirect.length > 3 && (
              <button type="button" onClick={() => setShowAll(true)} className="tap mt-2 min-h-9 w-full rounded-xl border border-dashed border-line text-xs font-semibold text-ink-soft">
                {t("welcome.moreFlights", { n: allDirect.length - 3 })}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Primary instant-board footer */}
      <footer className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-paper via-paper to-paper/0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 wideland:mx-auto wideland:w-full wideland:max-w-md">
        <button type="button" onClick={() => {
          buzz(20);
          if (state.settings.cabinSound) cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
          commitPlan();
          startSession(dispatch, state.settings, {
            minutes,
            activity: state.settings.activity,
            customActivity: state.settings.activity === "custom" ? state.settings.customActivity || undefined : undefined,
          });
          router.push("/focus");
        }} data-magnetic="" className="tap cta flex min-h-14 w-full items-center justify-center rounded-2xl bg-accent px-5 text-lg font-bold text-paper shadow-lg">
          {t("welcome.boardTime", { time: firstLabelTime })}
        </button>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-soft">
          <span>{t("welcome.private")}</span>
          <button type="button" onClick={() => { buzz(8); commitPlan(); window.scrollTo({ top: 0 }); }} className="tap min-h-9 shrink-0 font-semibold text-ink underline underline-offset-4">
            {t("welcome.later")}
          </button>
        </div>
      </footer>
    </div>
  );
}
