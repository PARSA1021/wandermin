"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buzz, startSession } from "@/components/session";
import { CITIES, getCity, getCountry } from "@/data";
import { rateOf } from "@/config/travel";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { CrewDuty } from "@/components/CrewDuty";
import { DestinationPicker } from "@/components/Pickers";
import { Onboarding } from "@/components/Onboarding";
import { Notice } from "@/components/Notice";
import { BackupReminder } from "@/components/BackupReminder";
import { ReplyBanner } from "@/components/ReplyBanner";
import { NoteReview } from "@/components/NoteReview";
import { HowItWorksButton } from "@/components/HowItWorks";
import { InstallCard } from "@/components/InstallCard";
import { Postmarks } from "@/components/Postmarks";
import { ArtImage } from "@/components/ArtImage";
import { passJob, postcardJob } from "@/components/PostcardViewer";
import { getSceneAvailable } from "@/features/art/available";
import { useNow } from "@/components/hooks";
import { ceilMinutes, elapsedMs } from "@/features/focus/timer";
import { flightLeftMs, plannedSessionMs } from "@/store/state";
import { fitSessionMinutes } from "@/features/travel/next";
import { livePass } from "@/features/tickets/passes";
import { computeFlightStats, getRank } from "@/features/travel/rewards";
import type { MessageKey } from "@/i18n";

export default function HomePage() {
  const { state, journey, timeZone, dispatch } = useApp();
  const router = useRouter();
  const { t, name, fmt } = useI18n();
  const now = useNow(state.active ? 5_000 : 60_000);
  if (!state.plan || !journey) return <Onboarding />;

  const crew = state.settings.seatPref === "crew";
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? t("home.greeting.morning") : hour < 18 ? t("home.greeting.afternoon") : t("home.greeting.evening");
  const leg = journey.currentLeg;
  const liveKm = leg ? Math.min(leg.legKm, leg.travelledKm + (state.active?.kind === "focus" ? (elapsedMs(state.active, now) / 60000) * state.active.kmPerMinute : 0)) : 0;
  const liveProgress = leg ? liveKm / leg.legKm : 0;
  const liveRemaining = leg ? leg.legKm - liveKm : 0;

  const stats = computeFlightStats(state.ledger, journey, state.plan.departureId, state.settings.dailyGoalMinutes, now, timeZone);
  const rank = getRank(journey.arrivals.length);
  const recent = [...journey.arrivals].reverse().slice(0, 6);
  const here = getCity(journey.lastCityId);
  const quickMinutes = fitSessionMinutes(state.settings.defaultMinutes, flightLeftMs(state));
  const quick = plannedSessionMs(state, quickMinutes);
  const finalStop = state.plan.stops.at(-1);
  const collectedCities = new Set(journey.arrivals.map((a) => a.cityId)).size;
  const rate = rateOf(state.settings.speedMode);
  const heroPass = leg ? livePass(state.plan, state.ledger, timeZone, state.active?.kind === "focus"
    ? { startedAt: state.active.startedAt, elapsedMinutes: elapsedMs(state.active, now) / 60000, kmPerMinute: state.active.kmPerMinute, seatPref: state.settings.seatPref }
    : { startedAt: Math.floor(now / 300_000) * 300_000, elapsedMinutes: 0, kmPerMinute: rate, seatPref: state.settings.seatPref }) : null;

  return (
    <div className="flex flex-col gap-5">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-ink-soft">{greeting}</p>
            {crew && <span className="rounded-md bg-[#16233f] px-2 py-0.5 text-[11px] font-black tracking-[0.16em] text-[#e3c27a]" data-crew-badge="">CREW</span>}
            {state.ledger.length > 0 && (
              <Link href="/journal" className="tap inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
                <span>{t(`rewards.rank.${rank.current.id}` as MessageKey)}</span>
                {stats.currentStreak > 0 && <span className="text-ink-soft">· {t("rewards.streakShort", { days: stats.currentStreak })}</span>}
              </Link>
            )}
          </div>
          <HowItWorksButton />
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          {leg && liveKm > 0
            ? t("home.inFlight", { city: name(getCity(leg.toId).name), percent: Math.floor(liveProgress * 100) })
            : t(!crew ? "home.currentLocation" : journey.lastCityId === state.plan.departureId ? "crew.atBase" : "crew.onLayover", { place: name(here.name) })}
        </h1>
      </header>
      <Notice />
      <ReplyBanner />
      <NoteReview />
      {crew && <CrewDuty now={now} />}

      {leg ? (
        <section className="grid gap-4 rounded-3xl border border-line bg-card p-4 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
          {heroPass && <div data-tilt="" data-parallax="0.06"><ArtImage eager className="w-full" job={passJob(heroPass, state.settings.penName)} alt={`${name(getCity(heroPass.fromId).name)} → ${name(getCity(heroPass.toId).name)}`} /></div>}
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-sm font-semibold text-ink-soft">{t("home.nextDestination", { city: name(getCity(leg.toId).name) })} · {name(getCountry(getCity(leg.toId).countryCode).name)}</p>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-paper-deep" role="progressbar" aria-label={t("home.nextDestination", { city: name(getCity(leg.toId).name) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(liveProgress * 100)}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, liveProgress * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm tabular text-ink-soft">
                <b className="text-ink">{t("home.remainingFocus", { minutes: Math.ceil(liveRemaining / (state.active?.kind === "focus" ? state.active.kmPerMinute : rate)) })}</b> <span className="text-xs">· {fmt(Math.round(liveRemaining))} km</span>
              </p>
            </div>
            {state.active ? (
              <Link href="/focus" className="flex min-h-14 items-center justify-center rounded-2xl bg-ink px-6 text-lg font-bold text-paper shadow">{t("nav.focus")} →</Link>
            ) : (
              <div className="flex flex-col items-stretch gap-1">
                <button onClick={() => {
                  buzz(20);
                  startSession(dispatch, state.settings, {
                    minutes: quickMinutes,
                    activity: state.settings.activity,
                    customActivity: state.settings.activity === "custom" ? state.settings.customActivity || undefined : undefined,
                  });
                  router.push("/focus");
                }} data-magnetic="" className="cta min-h-14 rounded-2xl bg-accent px-6 text-lg font-bold text-paper">
                  {quick.capped && finalStop
                    ? t("home.quickStartLand", { city: name(getCity(finalStop).name), time: t("timer.duration", { count: ceilMinutes(quick.ms) }) })
                    : t("home.quickStart", { minutes: state.settings.defaultMinutes })}
                </button>
                <div className="flex flex-wrap items-center justify-center gap-x-4">
                  <Link href="/focus#setup" className="flex min-h-11 items-center text-sm font-semibold text-ink-soft underline underline-offset-4">{t("home.customize")}</Link>
                  <Link href="/map#change" className="flex min-h-11 items-center text-sm font-semibold text-ink-soft underline underline-offset-4">{t("home.changeDest")}</Link>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {journey.arrivals.length > 0 && <p className="font-semibold">{t("home.arrivedAll", { city: name(here.name) })}</p>}
          <DestinationPicker />
        </>
      )}

      {/* Daily flight goal, streak & compact journey milestone */}
      {state.ledger.length > 0 && (
        <section aria-label={t("rewards.dailyGoalLabel")} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card px-4 py-3 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-bold">
                {stats.dailyGoalMet ? `✓ ${t("rewards.dailyGoalDone")}` : t("rewards.dailyGoalLabel")}
              </span>
              <span className="text-xs font-semibold text-ink-soft tabular">
                {fmt(Math.round(stats.todayMinutes))} / {fmt(stats.dailyGoalMinutes)} {t("rewards.minUnit")}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-deep">
              <div className={`h-full rounded-full transition-[width] ${stats.dailyGoalMet ? "bg-ok" : "bg-accent"}`} style={{ width: `${Math.max(stats.todayMinutes > 0 ? 4 : 0, stats.dailyProgress * 100)}%` }} />
            </div>
          </div>
          <div className="flex-1" data-postmarks="">
            <div className="flex items-baseline justify-between gap-2 text-sm"><span className="font-bold">{t("rewards.streakLabel")}</span><span className="text-xs font-semibold text-ink-soft tabular">{t("rewards.streakDays", { days: stats.currentStreak })}</span></div>
            <Postmarks days={stats.last28Days.slice(-7)} label={t("rewards.streakLabel")} className="mt-1.5 max-w-72" />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-line pt-2 text-xs sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <div>
              <span className="block text-ink-soft">{t("collection.title")}</span>
              <b className="text-sm tabular">{collectedCities}/{CITIES.length}</b>
            </div>
            <Link href="/journal#pilot-log" className="tap min-h-10 inline-flex items-center rounded-xl border border-line bg-paper px-3 font-semibold text-ink">
              {t("rewards.viewBadges")}
            </Link>
          </div>
        </section>
      )}

      <BackupReminder now={now} />
      <InstallCard dismissible />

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
