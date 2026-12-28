"use client";
import Link from "next/link";
import { getCity } from "@/data";
import { currentRate, paceOf } from "@/features/travel/time";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { CrewClocks, CrewDuty } from "./CrewDuty";
import { Onboarding } from "./Onboarding";
import { FlightSetup } from "./FlightSetup";
import { GateBanner } from "./Together";
import { HowItWorksButton } from "./HowItWorks";
import { HomePrompts } from "./HomePrompts";
import { ArtImage } from "./ArtImage";
import { postcardJob } from "./PostcardViewer";
import { getSceneAvailable } from "@/features/art/available";
import { useNow } from "./hooks";
import { elapsedMs } from "@/features/focus/timer";
import { computeFlightStats, getRank } from "@/features/travel/rewards";
import type { MessageKey } from "@/i18n";

/** One place to start from: how long, what for, go. The same screen answers "/" and "/focus" while nothing is flying. */
export function HomeScreen({ justFinished = false, onClearFinished = () => {} }: { justFinished?: boolean; onClearFinished?: () => void }) {
  const { state, journey, timeZone } = useApp();
  const { t, name, fmt } = useI18n();
  const now = useNow(state.active ? 5_000 : 60_000);
  if (!state.plan || !journey) return <Onboarding />;

  const crew = state.settings.seatPref === "crew";
  const leg = journey.currentLeg;
  const liveKm = leg ? Math.min(leg.legKm, leg.travelledKm + (state.active?.kind === "focus" ? (elapsedMs(state.active, now) / 60000) * state.active.kmPerMinute : 0)) : 0;
  const liveProgress = leg ? liveKm / leg.legKm : 0;
  const liveRemaining = leg ? leg.legKm - liveKm : 0;

  const stats = computeFlightStats(state.ledger, journey, state.plan.departureId, state.settings.dailyGoalMinutes, now, timeZone);
  const rank = getRank(journey.arrivals.length);
  const recent = [...journey.arrivals].reverse().slice(0, 3);
  const here = getCity(journey.lastCityId);
  const rate = currentRate(journey, paceOf(state.settings.speedMode));
  return (
    <div className="flex flex-col gap-5">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {crew && <span className="rounded-md bg-[#16233f] px-2 py-0.5 text-xs font-black tracking-[0.16em] text-[#e3c27a]" data-crew-badge="">CREW</span>}
            {state.ledger.length > 0 && (
              <Link href="/journal" className="tap inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
                <span>{t(`rewards.rank.${rank.current.id}` as MessageKey)}</span>
                {stats.currentStreak > 0 && <span className="text-ink-soft">· {t("rewards.streakShort", { days: stats.currentStreak })}</span>}
              </Link>
            )}
          </div>
          <HowItWorksButton />
        </div>
        <h1 className="mt-1 break-keep text-2xl font-bold sm:text-3xl">
          {leg && state.active?.kind === "focus"
            ? t("home.inFlight", { city: name(getCity(leg.toId).name), percent: Math.floor(liveProgress * 100) })
            : leg && liveKm > 0 ? t("home.leftTo", { city: name(getCity(leg.toId).name), minutes: Math.ceil(liveRemaining / rate) })
            : t(!crew ? "home.currentLocation" : journey.lastCityId === state.plan.departureId ? "crew.atBase" : "crew.onLayover", { place: name(here.name) })}
        </h1>
      </header>
      <GateBanner />
      {crew && <div className="overflow-hidden rounded-3xl bg-[#16233f] text-[#f3ead3]"><CrewClocks now={now} /></div>}

      {state.active ? (
        <section className="airmail flex flex-col gap-4 rounded-3xl border border-line bg-card p-5 pt-7">
          <div className="h-2.5 overflow-hidden rounded-full bg-paper-deep" role="progressbar" aria-label={t("nav.focus")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(liveProgress * 100)}><div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, liveProgress * 100)}%` }} /></div>
          <Link href="/focus" className="tap flex min-h-14 items-center justify-center rounded-2xl bg-ink px-6 text-lg font-bold text-paper">{t("home.backToFlight")}</Link>
        </section>
      ) : !state.gate && <FlightSetup now={now} justFinished={justFinished} onClearFinished={onClearFinished} />}

      {/* today at a glance, one tap from the full record */}
      {state.ledger.length > 0 && (
        <Link href="/journal#log" data-today="" className="tap flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm">
          <span className="shrink-0 font-bold">{stats.dailyGoalMet ? `✓ ${t("rewards.dailyGoalDone")}` : t("home.today")}</span>
          <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-paper-deep" aria-hidden="true"><span className={`block h-full rounded-full ${stats.dailyGoalMet ? "bg-ok" : "bg-accent"}`} style={{ width: `${Math.max(stats.todayMinutes > 0 ? 4 : 0, stats.dailyProgress * 100)}%` }} /></span>
          <span className="shrink-0 font-semibold text-ink-soft tabular">{fmt(Math.round(stats.todayMinutes))}/{fmt(stats.dailyGoalMinutes)} {t("rewards.minUnit")}</span>
          <span aria-hidden="true" className="text-ink-soft">›</span>
        </Link>
      )}

      {crew && <CrewDuty now={now} />}
      <HomePrompts now={now} />

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold">{t("home.recent")}</h2>
          {recent.length > 0 && <Link href="/journal" className="tap -my-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-ink-soft underline underline-offset-4">{t("home.seeAll")}</Link>}
        </div>
        {recent.length === 0 ? (
          leg ? (
            <div className="grid items-center gap-4 rounded-2xl border border-dashed border-line p-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
              <div className="ghost-card overflow-hidden rounded-md">
                <ArtImage job={{ kind: "postcard", cityId: leg.toId, fromId: leg.fromId, arrivedAt: Date.UTC(2026, 0, 1), focusMinutesAtArrival: 0, timeZone, ghost: true }} alt="" />
              </div>
              <p className="text-ink-soft">
                <b className="block text-ink">{t("home.firstCardTitle", { city: name(getCity(leg.toId).name) })}</b>
                {t("home.noDiscoveries", { minutes: Math.ceil(leg.remainingKm / rate) })}
              </p>
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-line p-5 text-ink-soft">{t("journal.empty")}</p>
          )
        ) : (
          <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
            {recent.map((a) => {
              return getSceneAvailable(a.cityId) && (
                <li key={`${a.cityId}-${a.arrivedAt}`} className="w-[78%] shrink-0 snap-start sm:w-auto">
                  <Link href="/journal" data-cursor={t("ui.cursorOpen")} className="tap block"><ArtImage className="rounded-lg shadow" job={postcardJob(a, timeZone)} alt={name(getCity(a.cityId).name)} /></Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
