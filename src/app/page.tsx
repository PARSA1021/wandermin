"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buzz, startSession } from "@/components/session";
import { CITIES, COUNTRIES, getCity, getCountry } from "@/data";
import { rateOf } from "@/config/travel";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { DestinationPicker } from "@/components/Pickers";
import { Onboarding } from "@/components/Onboarding";
import { Notice } from "@/components/Notice";
import { NoteReview } from "@/components/NoteReview";
import { HowItWorksButton } from "@/components/HowItWorks";
import { InstallCard } from "@/components/InstallCard";
import { FirstTrip } from "@/components/FirstTrip";
import { ArtImage } from "@/components/ArtImage";
import { postcardJob } from "@/components/PostcardViewer";
import { getSceneAvailable } from "@/features/art/available";
import { useNow } from "@/components/hooks";
import { ceilMinutes, elapsedMs } from "@/features/focus/timer";
import { flightLeftMs, plannedSessionMs } from "@/store/state";
import { fitSessionMinutes } from "@/features/travel/next";
import { livePass } from "@/features/tickets/passes";
import { computeFlightStats, getPilotRank } from "@/features/travel/rewards";
import type { MessageKey } from "@/i18n";

export default function HomePage() {
  const { state, journey, timeZone, dispatch } = useApp();
  const router = useRouter();
  const { t, name, fmt } = useI18n();
  const now = useNow(state.active ? 5_000 : 60_000);
  if (!state.plan || !journey) return <Onboarding />;

  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? t("home.greeting.morning") : hour < 18 ? t("home.greeting.afternoon") : t("home.greeting.evening");
  const leg = journey.currentLeg;
  const liveKm = leg ? Math.min(leg.legKm, leg.travelledKm + (state.active?.kind === "focus" ? (elapsedMs(state.active, now) / 60000) * state.active.kmPerMinute : 0)) : 0;
  const liveProgress = leg ? liveKm / leg.legKm : 0;
  const liveRemaining = leg ? leg.legKm - liveKm : 0;

  const stats = computeFlightStats(state.ledger, journey, state.plan.departureId, state.settings.dailyGoalMinutes, now, timeZone);
  const rank = getPilotRank(journey.totalKm);
  const recent = [...journey.arrivals].reverse().slice(0, 6);
  const here = getCity(journey.lastCityId);
  const quickMinutes = fitSessionMinutes(state.settings.defaultMinutes, flightLeftMs(state));
  const quick = plannedSessionMs(state, quickMinutes);
  const finalStop = state.plan.stops.at(-1);
  const stampCount = new Set([...(state.ledger.length ? [getCity(state.plan.departureId).countryCode] : []), ...journey.arrivals.map((a) => getCity(a.cityId).countryCode)]).size;
  const rate = rateOf(state.settings.speedMode);
  const heroPass = leg ? livePass(state.plan, state.ledger, timeZone, state.active?.kind === "focus"
    ? { startedAt: state.active.startedAt, elapsedMinutes: elapsedMs(state.active, now) / 60000, kmPerMinute: state.active.kmPerMinute }
    : { startedAt: Math.floor(now / 300_000) * 300_000, elapsedMinutes: 0, kmPerMinute: rate }) : null;

  return (
    <div className="flex flex-col gap-5">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-ink-soft">{greeting}</p>
            {state.ledger.length > 0 && (
              <Link href="/journal" className="tap inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
                <span className="text-accent">{rank.current.code}</span>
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
            : t("home.currentLocation", { place: name(here.name) })}
        </h1>
      </header>
      <Notice />
      <NoteReview />

      {leg ? (
        <section className="grid gap-4 rounded-3xl border border-line bg-card p-4 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
          {heroPass && <ArtImage eager className="w-full" job={{ kind: "pass", input: heroPass }} alt={`${name(getCity(heroPass.fromId).name)} → ${name(getCity(heroPass.toId).name)}`} />}
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-sm font-semibold text-ink-soft">{t("home.nextDestination", { city: name(getCity(leg.toId).name) })} · {name(getCountry(getCity(leg.toId).countryCode).name)}</p>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-paper-deep" role="progressbar" aria-label={t("home.nextDestination", { city: name(getCity(leg.toId).name) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(liveProgress * 100)}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, liveProgress * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm tabular text-ink-soft">
                {t("travel.remaining", { km: fmt(Math.round(liveRemaining)), city: name(getCity(leg.toId).name) })} · {t("home.remainingFocus", { minutes: Math.ceil(liveRemaining / (state.active?.kind === "focus" ? state.active.kmPerMinute : rate)) })}
              </p>
            </div>
            {state.active ? (
              <Link href="/focus" className="flex min-h-14 items-center justify-center rounded-2xl bg-ink px-6 text-lg font-bold text-paper shadow">{t("nav.focus")} →</Link>
            ) : (
              <div className="flex flex-col items-stretch gap-1">
                <button onClick={() => {
                  buzz(20);
                  startSession(dispatch, state.settings, { minutes: quickMinutes, activity: state.settings.activity });
                  router.push("/focus");
                }} className="min-h-14 rounded-2xl bg-accent px-6 text-lg font-bold text-paper shadow">
                  {quick.capped && finalStop
                    ? t("home.quickStartLand", { city: name(getCity(finalStop).name), time: t("timer.duration", { count: ceilMinutes(quick.ms) }) })
                    : t("home.quickStart", { minutes: state.settings.defaultMinutes })}
                </button>
                <div className="flex flex-wrap items-center justify-center gap-x-4">
                  <Link href="/focus" className="flex min-h-11 items-center text-sm font-semibold text-ink-soft underline underline-offset-4">{t("home.customize")}</Link>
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

      {/* Daily flight goal & streak card (shown once the traveller has completed at least 1 flight) */}
      {state.ledger.length > 0 && (
        <section aria-label={t("rewards.dailyGoalLabel")} className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-4 py-3 sm:flex-row sm:items-center sm:gap-5">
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
          <div className="flex items-center justify-between gap-3 border-t border-line pt-2 text-xs sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <div>
              <span className="block text-ink-soft">{t("rewards.streakLabel")}</span>
              <b className="text-sm tabular">{t("rewards.streakDays", { days: stats.currentStreak })}</b>
            </div>
            <Link href="/journal#pilot-log" className="tap min-h-10 inline-flex items-center rounded-xl border border-line bg-paper px-3 font-semibold text-ink">
              {t("rewards.viewBadges")}
            </Link>
          </div>
        </section>
      )}

      <FirstTrip />
      <InstallCard dismissible />

      {state.ledger.length > 0 && (
        <section aria-label={t("home.statsLabel")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {[
            [t("journal.totalFocus"), t("journal.minutesShort", { minutes: fmt(Math.round(journey.totalFocusMinutes)) })],
            [t("home.today"), t("journal.minutesShort", { minutes: fmt(Math.round(stats.todayMinutes)) })],
            [t("journal.distance"), `${fmt(Math.round(journey.totalKm))} km`],
            [t("journal.cities"), fmt(new Set(journey.arrivals.map((a) => a.cityId)).size)],
          ].map(([label, value], i) => (
            <div key={i} className="flex shrink-0 items-baseline gap-2 rounded-full border border-line bg-card px-4 py-2">
              <span className="text-xs text-ink-soft">{label}</span>
              <span className="font-bold tabular">{value}</span>
            </div>
          ))}
          {[[t("collection.title"), `${new Set(journey.arrivals.map((a) => a.cityId)).size}/${CITIES.length}`], [t("passport.title"), `${stampCount}/${COUNTRIES.length}`]].map(([label, value]) => (
            <Link key={label} href="/journal" className="tap flex shrink-0 items-baseline gap-2 rounded-full border border-accent/40 bg-accent/10 px-4 py-2">
              <span className="text-xs text-accent">{label}</span>
              <span className="font-bold tabular text-accent">{value}</span>
            </Link>
          ))}
        </section>
      )}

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
                  <Link href="/journal" className="tap block"><ArtImage className="rounded-lg shadow" job={postcardJob(a, timeZone)} alt={name(getCity(a.cityId).name)} /></Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
