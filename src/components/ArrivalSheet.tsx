"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCity, getCountry } from "@/data";
import { getSceneAvailable } from "@/features/art/available";
import { BREAK_MINUTES } from "@/features/focus/timer";
import { legPasses } from "@/features/tickets/passes";
import { computeJourney } from "@/features/travel/journey";
import { computeBadges, computeFlightStats, getRank } from "@/features/travel/rewards";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import type { MessageKey } from "@/i18n";
import { ArtImage } from "./ArtImage";
import { BottomSheet } from "./BottomSheet";
import { Stamp, fmtDate } from "./Passport";
import { afterLayersClosed } from "./backStack";
import { CardStylePicker } from "./CardStylePicker";
import { SectorReport } from "./CrewFlight";
import { KeepPictures } from "./KeepPictures";
import { LandingLog } from "./LandingLog";
import { NoteReview } from "./NoteReview";
import { passJob, postcardJob } from "./PostcardViewer";
import { SendCard, SendIcon } from "./SendCard";
import { NextFlights } from "./Pickers";
import { buzz, startSession } from "./session";
import { hoursAhead, localClock } from "@/features/travel/localTime";

const fmtHours = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(1).replace(/\.0$/, ""));

const CONFETTI = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2, r = 46 + (i % 3) * 18;
  return { dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r * 0.8 - 10), rot: (i * 47) % 360, color: ["#c8322a", "#f2c14e", "#2f8f6a", "#3a78c8", "#e88aa0"][i % 5]! };
});

/** The arrival celebration: stamped boarding pass, the new postcard, country stamp, and earned rewards. */
export function ArrivalSheet() {
  const { state, journey, dispatch, timeZone } = useApp();
  const { t, name, fmt } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [sending, setSending] = useState<string | null>(null);
  const cityId = state.pendingArrivals[0];

  const arrival = cityId && journey ? [...journey.arrivals].reverse().find((a) => a.cityId === cityId) : undefined;
  // someone reading a postcard they were sent isn't interrupted by their own arrival
  if (!cityId || !journey || !state.plan || !arrival || /^\/(card|fly)\//.test(pathname)) return null;

  const city = getCity(cityId);
  const country = getCountry(city.countryCode);
  const pass = legPasses(state.plan, state.ledger, timeZone, state.settings.seatPref).find((p) => p.legIndex === arrival.legIndex);
  const firstInCountry = journey.arrivals.findIndex((a) => getCity(a.cityId).countryCode === city.countryCode) === journey.arrivals.indexOf(arrival)
    && city.countryCode !== getCity(state.plan.departureId).countryCode;
  const ack = () => dispatch({ type: "ack-arrival", cityId });
  const routeDone = !journey.currentLeg && state.pendingArrivals.length === 1;
  const job = postcardJob(arrival, timeZone);
  const hasCard = getSceneAvailable(cityId);

  // Compare rewards before and after the arriving session to highlight newly unlocked milestones
  const prevLedger = state.ledger.filter((s) => s.id !== arrival.sessionId);
  const prevJourney = computeJourney(state.plan, prevLedger);
  const prevRank = getRank(prevJourney.arrivals.length);
  const currRank = getRank(journey.arrivals.length);
  const rankedUp = currRank.current.id !== prevRank.current.id;
  const prevStats = computeFlightStats(prevLedger, prevJourney, state.plan.departureId, state.settings.dailyGoalMinutes, arrival.arrivedAt, timeZone);
  const currStats = computeFlightStats(state.ledger, journey, state.plan.departureId, state.settings.dailyGoalMinutes, arrival.arrivedAt, timeZone);
  const prevEarned = new Set(computeBadges(prevStats, prevJourney).filter((b) => b.earned).map((b) => b.id));
  const newBadges = computeBadges(currStats, journey).filter((b) => b.earned && !prevEarned.has(b.id));
  const sessionInfo = state.ledger.find((s) => s.id === arrival.sessionId);
  const flownMin = sessionInfo ? Math.round(sessionInfo.focusedMs / 60_000) : 0;
  const leftoverMin = state.settings.defaultMinutes - flownMin;

  if (sending === arrival.sessionId + cityId) return (
    <BottomSheet open onClose={ack} labelledBy="send-title" wide>
      <SendCard card={{ cityId, fromId: arrival.fromId, arrivedAt: arrival.arrivedAt, focusMinutes: arrival.focusMinutesAtArrival, style: arrival.cardStyle, foil: arrival.nonstop }} pass={pass} log={sessionInfo?.log} onBack={() => setSending(null)} />
    </BottomSheet>
  );

  return (
    <BottomSheet open onClose={ack} labelledBy="arrival-title" wide>
      <div className="px-5 pb-6 pt-2 sm:p-7 wideland:grid wideland:grid-cols-2 wideland:items-start wideland:gap-x-6 short:p-4">
        <div className="wideland:col-start-1">
          <p className="text-xs font-black tracking-[0.25em] text-accent">{t("journey.arrived").toUpperCase()}</p>
          <h2 id="arrival-title" className="mt-1 text-2xl font-bold sm:text-3xl">{t("arrival.title", { city: name(city.name) })}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {state.settings.seatPref === "crew" ? t("arrival.crewLayover", { city: name(city.name) }) : t("arrival.reached", { minutes: Math.round(arrival.focusMinutesAtArrival) })}
          </p>
          {journey.arrivals.length === 1 && <p className="mt-2 text-sm font-semibold text-ink" data-where-cards="">📮 {t("arrival.whereCards")}</p>}
          {state.ledger.find((s) => s.id === arrival.sessionId)?.nonstop && (
            <p className="nonstop-badge mt-2 inline-flex items-center gap-2 rounded-full border border-[#c9a13b]/60 bg-[#f6e7b8] px-3 py-1 text-xs font-bold text-[#6b5210]" data-nonstop="">
              <span aria-hidden="true">✦</span>{t("flight.nonstop")} · <span className="font-semibold">{t("flight.nonstopBody")}</span>
            </p>
          )}

          {pass && (
            <div className="relative mt-5 short:mt-3">
              <ArtImage eager className="stamp-hit" job={passJob(pass, state.settings.penName)} alt={`${name(getCity(pass.fromId).name)} → ${name(city.name)}`} />
              {CONFETTI.map((c, i) => <span key={i} aria-hidden="true" className="confetti" style={{ left: "38%", top: "36%", background: c.color, ["--dx" as string]: `${c.dx}px`, ["--dy" as string]: `${c.dy}px`, ["--rot" as string]: `${c.rot}deg` }} />)}
            </div>
          )}
        </div>
        {pass && state.settings.seatPref === "crew" && <SectorReport pass={pass} baseId={state.plan.departureId} now={arrival.arrivedAt} />}
        {hasCard && (
          <div className={`deal-in mt-4 wideland:col-start-2 wideland:row-span-3 wideland:row-start-1 wideland:mt-0 ${!sessionInfo?.nonstop && sessionInfo && sessionInfo.kmPerMinute <= 20 ? "airmail-frame shadow-xl" : ""}`}>
            <ArtImage eager className="rounded-lg shadow-lg" job={job} alt={`${name(city.name)} postcard`} />
          </div>
        )}

        <div className="mt-5 flex flex-col gap-3 wideland:col-start-1">
          {hasCard && state.replyTo && (
            <button type="button" data-send-open="" onClick={() => { buzz(10); setSending(arrival.sessionId + cityId); }} data-magnetic="" className="tap cta flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-paper">
              <SendIcon />{state.replyTo.write ? t("to.send", { name: state.replyTo.name }) : state.replyTo.name ? t("mail.replySend", { name: state.replyTo.name }) : t("mail.replySendAnon")}
            </button>
          )}
          <NoteReview />
          <LandingLog key={arrival.sessionId} sessionId={arrival.sessionId} />
          {hasCard && <CardStylePicker sessionId={arrival.sessionId} job={job} />}
          {hasCard && <KeepPictures card={job} pass={pass ? passJob(pass, state.settings.penName) : null} initial="both" />}
          {hasCard && !state.replyTo && (
            <button type="button" data-send-open="" onClick={() => { buzz(10); setSending(arrival.sessionId + cityId); }} data-magnetic="" className="tap cta flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-paper">
              <SendIcon />{t("mail.send")}
            </button>
          )}
        </div>

        <div className="rise-late mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-paper p-4 text-sm sm:grid-cols-3 wideland:col-start-1 short:mt-3 short:p-3">
          <div className="flex items-center gap-2">
            {firstInCountry && <span className="stamp-in shrink-0" style={{ animationDelay: "900ms" }}><Stamp size={56} info={{ code: country.code, label: country.postcardLabel, date: fmtDate(arrival.arrivedAt, city.tz), kind: "arrival" }} /></span>}
            <div><p className="text-ink-soft">{name(country.name)}</p><p className="font-semibold">{firstInCountry ? t("passport.newStamp") : "✓"}</p></div>
          </div>
          <div><p className="text-ink-soft">{t("arrival.capital")}</p><p className="font-semibold">{country.capital ? name(country.capital) : "—"}</p></div>
          <div><p className="text-ink-soft">{t("arrival.landmark")}</p><p className="font-semibold">{name(city.landmark.name)}</p></div>
          <div data-local-time=""><p className="text-ink-soft">{t("arrival.localTime")}</p>
            <p className="font-semibold tabular">{localClock(arrival.arrivedAt, city.tz)}
              <span className="block text-xs font-normal text-ink-soft">{(() => { const h = hoursAhead(city.tz, timeZone, arrival.arrivedAt); const n = fmtHours(Math.abs(h)); return h === 0 ? t("arrival.sameTime") : h > 0 ? t("arrival.ahead", { hours: n }) : t("arrival.behind", { hours: n }); })()}</span>
            </p>
          </div>
        </div>

        {/* Reward unlock summary (rank up, new badges, daily progress) */}
        <div className="rise-late mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper/70 px-4 py-3 text-xs wideland:col-start-1">
          <span className="font-bold text-ink">
            {rankedUp ? t("rewards.rankUp", { rank: t(`rewards.rank.${currRank.current.id}` as MessageKey) }) : t(`rewards.rank.${currRank.current.id}` as MessageKey)}
          </span>
          <span className="text-ink-soft tabular">· {t("rewards.dailyProgressInline", { done: fmt(Math.round(currStats.todayMinutes)), goal: fmt(currStats.dailyGoalMinutes) })}</span>
          {newBadges.map((b) => (
            <span key={b.id} className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-bold text-accent">
              ★ {t(`rewards.badge.${b.id}.name` as MessageKey)}
            </span>
          ))}
        </div>

        {routeDone && leftoverMin >= 5 && state.ledger.length > 1 && (
          <p className="mt-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-xs font-semibold text-ink wideland:col-start-1">
            ✈ {t("arrival.connectingHint", { leftover: leftoverMin })}
          </p>
        )}
        {routeDone && <div className="wideland:col-start-1"><NextFlights onPick={ack} navigate={(go) => setTimeout(() => afterLayersClosed(go), 0)} /></div>}

        {!state.active && state.pendingArrivals.length === 1 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 wideland:col-start-1">
            {BREAK_MINUTES.map((m) => (
              <button key={m} type="button" onClick={() => {
                buzz(10);
                ack();
                startSession(dispatch, state.settings, { minutes: m, activity: state.settings.activity, kind: "break" });
                setTimeout(() => afterLayersClosed(() => router.push("/focus")), 0);
              }} className="tap min-h-10 rounded-full border border-line bg-paper px-3.5 text-xs font-semibold text-ink-soft hover:border-ink hover:text-ink">
                {t("focus.takeBreak", { minutes: m })}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse wideland:col-start-1 short:mt-3 tiny:flex-col">
          <button data-arrival-close="" onClick={() => { ack(); if (routeDone) setTimeout(() => afterLayersClosed(() => router.push("/")), 0); }} className={`tap min-h-12 flex-1 whitespace-nowrap rounded-xl px-4 font-semibold ${routeDone ? "border border-ink text-ink" : "bg-ink text-paper"}`}>
            {routeDone ? t("arrival.otherPlaces") : t("arrival.next")}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
