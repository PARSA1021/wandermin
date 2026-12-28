"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CITIES, COUNTRIES, getCity, getCountry } from "@/data";
import { paceOf } from "@/features/travel/time";
import type { PostcardJob } from "@/features/art/jobs";
import { CARD_STYLES, lightAt, type CardStyle } from "@/features/postcards/styles";
import { localClock } from "@/features/travel/localTime";
import { optionsForMinutes } from "@/features/travel/next";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { FlipCard, Handwriting } from "./MailCard";
import { guessDeparture } from "./Onboarding";
import { useNow } from "./hooks";
import { buzz } from "./session";

const TIMES = [15, 25, 45, 60, 90, 120];
const ROWS = ["after", "record", "share", "next"] as const;
const PROMISES = ["account", "ads", "data", "offline", "free"] as const;

/**
 * Why this is worth using, shown rather than claimed: pick how long you have and see the very postcard
 * that flight would land now — the real city in reach, in the light it will have when you get there.
 */
export function WhyPage() {
  const { state, journey, timeZone } = useApp();
  const { t, name, fmt } = useI18n();
  const now = useNow(60_000);
  const [minutes, setMinutes] = useState(25);
  const [style, setStyle] = useState<CardStyle>("classic");
  const [flipped, setFlipped] = useState(false);
  const from = journey?.lastCityId ?? state.plan?.departureId ?? guessDeparture(timeZone);
  const rate = paceOf(state.settings.speedMode);
  const pick = useMemo(() => optionsForMinutes(from, new Set([from]), new Set(), minutes, rate, 1)[0], [from, minutes, rate]);
  if (!pick) return null;
  const city = getCity(pick.cityId), lands = Math.floor(now / 60_000) * 60_000 + pick.minutes * 60_000, light = lightAt(lands, city.tz);
  const card = { cityId: city.id, fromId: pick.via.at(-1) ?? from, arrivedAt: lands, focusMinutes: pick.minutes, style };
  const job: PostcardJob = { kind: "postcard", cityId: card.cityId, fromId: card.fromId, arrivedAt: lands, focusMinutesAtArrival: pick.minutes, timeZone: city.tz, light, style };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 pb-10" data-why="">
      <header>
        <Link href={state.plan ? "/profile" : "/"} className="tap -ml-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-ink-soft">← AIRMIND</Link>
        <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight [word-break:keep-all] sm:text-5xl">{t("why.title")}</h1>
        <p className="mt-3 max-w-xl leading-relaxed text-ink-soft [word-break:keep-all]">{t("why.lead")}</p>
      </header>

      <section aria-labelledby="why-try" className="rounded-3xl border border-line bg-card p-4 sm:p-6">
        <h2 id="why-try" className="text-xl font-bold">{t("why.tryTitle")}</h2>
        <div role="radiogroup" aria-labelledby="why-try" className="mt-3 flex flex-wrap gap-1.5">
          {TIMES.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={minutes === m} data-minutes={m} onClick={() => { buzz(8); setMinutes(m); setFlipped(false); }}
              className={`tap min-h-11 rounded-full border px-4 text-sm font-semibold tabular ${minutes === m ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft"}`}>{t("timer.duration", { count: m })}</button>
          ))}
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-[3fr_2fr] sm:items-center">
          <button type="button" onClick={() => { buzz(8); setFlipped((f) => !f); }} aria-label={flipped ? t("postcard.showFront") : t("postcard.showBack")} className="block w-full rounded-lg text-left">
            <FlipCard card={card} flipped={flipped}><Handwriting message={t("why.sample")} name="" /></FlipCard>
          </button>
          <div aria-live="polite">
            <p className="text-2xl font-bold" data-why-city="">{name(city.name)}</p>
            <p className="text-sm text-ink-soft">{name(getCountry(city.countryCode).name)} · {t("why.flight", { minutes: pick.minutes, km: fmt(Math.round(pick.km)) })}</p>
            <p className="mt-3 text-sm font-semibold [word-break:keep-all]">{t("why.landing", { city: name(city.name), time: localClock(lands, city.tz), light: t(`why.light.${light}`) })}</p>
            <p className="mt-2 text-xs text-ink-soft [word-break:keep-all]">{t("why.landingHint")}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2 border-t border-line pt-4" role="radiogroup" aria-label={t("card.style")}>
          {CARD_STYLES.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={style === s} onClick={() => { buzz(8); setStyle(s); setFlipped(false); }} className={`tap rounded-lg border-2 p-0.5 ${style === s ? "border-accent" : "border-transparent"}`}>
              <ArtImage job={{ ...job, style: s }} alt="" className="rounded" /><span className="mt-1 block text-xs text-ink-soft">{t(`card.styles.${s}`)}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="why-diff">
        <h2 id="why-diff" className="text-xl font-bold">{t("why.diffTitle")}</h2>
        <table className="mt-3 w-full border-collapse text-left text-sm [word-break:keep-all]">
          <thead><tr className="border-b-2 border-ink text-xs"><td className="w-[24%] py-2" /><th scope="col" className="w-[30%] py-2 pr-3 font-semibold text-ink-soft">{t("why.plain")}</th><th scope="col" className="py-2 font-bold">AIRMIND</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r} className="border-b border-line align-top"><th scope="row" className="py-3 pr-3 text-xs font-semibold text-ink-soft">{t(`why.rows.${r}.label`)}</th><td className="py-3 pr-3 text-ink-soft">{t(`why.rows.${r}.plain`)}</td><td className="py-3 font-semibold">{t(`why.rows.${r}.ours`)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-sm text-ink-soft tabular">{t("why.scale", { cities: CITIES.length, countries: COUNTRIES.length })}</p>
      </section>

      <section aria-labelledby="why-promise" className="rounded-3xl bg-[#1d2b52] p-5 text-[#f4ead0] sm:p-7">
        <h2 id="why-promise" className="text-xl font-bold">{t("why.promiseTitle")}</h2>
        <ul className="mt-3 divide-y divide-white/15 [word-break:keep-all]">
          {PROMISES.map((p) => <li key={p} className="grid gap-x-4 py-3 text-sm sm:grid-cols-[11rem_1fr]"><b>{t(`why.promises.${p}.title`)}</b><span className="opacity-85">{t(`why.promises.${p}.body`)}</span></li>)}
        </ul>
      </section>

      <Link href="/" onClick={() => buzz(12)} className="tap cta flex min-h-14 items-center justify-center rounded-2xl bg-accent px-5 text-lg font-bold text-paper">{state.plan ? t("why.back") : t("why.start")}</Link>
    </div>
  );
}
