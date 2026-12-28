"use client";
import Link from "next/link";
import { getCity } from "@/data";
import { legPasses } from "@/features/tickets/passes";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { Onboarding } from "@/components/Onboarding";
import { useEffect, useState } from "react";
import { PostcardViewer, passJob, postcardJob } from "@/components/PostcardViewer";
import { Inbox } from "@/components/Inbox";
import { CollectionBoard } from "@/components/CollectionBoard";
import { HowItWorksSheet } from "@/components/HowItWorks";
import { StateCard } from "@/components/PixelArt";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { Postmarks } from "@/components/Postmarks";
import { Passport } from "@/components/Passport";
import { CrewLogbook } from "@/components/CrewLogbook";
import { RecapCard, RecapSheet } from "@/components/WeekRecap";
import { weekRange } from "@/features/habit/recap";
import { PassViewer } from "@/components/PassViewer";
import { ArtImage } from "@/components/ArtImage";
import { shareFlightSummary } from "@/components/FlightCardShare";
import { buzz } from "@/components/session";
import { useNow } from "@/components/hooks";
import { computeBadges, computeFlightStats, getRank } from "@/features/travel/rewards";
import type { Arrival } from "@/features/travel/journey";
import type { MessageKey } from "@/i18n";

type JournalView = "postcards" | "passport" | "log";
/** Links from elsewhere open the right tab: #log, #crew-log, #passport, #pilot-log. */
const TAB_OF: Record<string, JournalView> = { "#log": "log", "#crew-log": "log", "#passport": "passport", "#pilot-log": "passport" };

export default function JournalPage() {
  const { state, journey, timeZone, dispatch } = useApp();
  const { t, name, fmt, date } = useI18n();
  const [viewing, setViewing] = useState<Arrival | null>(null);
  const [view, setView] = useState<JournalView>("postcards");
  const [allBadges, setAllBadges] = useState(false);
  const [recap, setRecap] = useState<number | null>(null);
  useEffect(() => {
    const read = () => { const v = TAB_OF[window.location.hash]; if (v) setView(v); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const [showAllPasses, setShowAllPasses] = useState(false);
  const [showAllSessions, setShowAllSessions] = useState(false);
  const [passOpen, setPassOpen] = useState<number | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [sharingSummary, setSharingSummary] = useState(false);
  const now = useNow(60_000);
  if (!state.plan || !journey) return <Onboarding />;

  const totalMin = Math.round(state.ledger.reduce((m, s) => m + s.focusedMs, 0) / 60000);
  const firstByCity = new Map<string, (typeof journey.arrivals)[number]>();
  for (const a of journey.arrivals) if (!firstByCity.has(a.cityId)) firstByCity.set(a.cityId, a);
  const countries = new Set([...firstByCity.keys()].map((id) => getCity(id).countryCode));
  const passes = legPasses(state.plan, state.ledger, timeZone, state.settings.seatPref).reverse();
  const openPass = passes.find((p) => p.legIndex === passOpen), openArrival = openPass && journey.arrivals.find((a) => a.legIndex === openPass.legIndex);
  const visiblePasses = showAllPasses ? passes : passes.slice(0, 2);

  const stats = computeFlightStats(state.ledger, journey, state.plan.departureId, state.settings.dailyGoalMinutes, now, timeZone);
  const rank = getRank(journey.arrivals.length);
  const badges = computeBadges(stats, journey);
  // earned ones, then the three closest to being earned
  const shownBadges = allBadges ? badges : [...badges.filter((b) => b.earned), ...badges.filter((b) => !b.earned).sort((a, b) => b.current / b.target - a.current / a.target).slice(0, 3)];
  const earnedCount = badges.filter((b) => b.earned).length;

  const flightsIn = (back: number) => { const w = weekRange(now, back); return state.ledger.filter((x) => x.completedAt >= w.from && x.completedAt < w.to).length; };

  const tiles: [string, string][] = [
    [t("journal.totalFocus"), totalMin >= 60 ? t("journal.hours", { hours: Math.floor(totalMin / 60), minutes: totalMin % 60 }) : t("journal.minutesShort", { minutes: totalMin })],
    [t("journal.distance"), `${fmt(Math.round(journey.totalKm))} km`],
    [t("journal.cities"), fmt(firstByCity.size)],
    [t("journal.countries"), fmt(countries.size)],
  ];

  const handleShareLog = async () => {
    setSharingSummary(true);
    buzz(10);
    try {
      await shareFlightSummary({
        rankLabel: t(`rewards.rank.${rank.current.id}` as MessageKey),
        rankCode: rank.current.code,
        kmLabel: t("journal.distance"),
        kmValue: `${fmt(Math.round(journey.totalKm))} km`,
        focusLabel: t("journal.totalFocus"),
        focusValue: tiles[0]![1],
        citiesLabel: t("journal.cities"),
        citiesValue: fmt(firstByCity.size),
        countriesLabel: t("journal.countries"),
        countriesValue: fmt(countries.size),
        streakLabel: t("rewards.streakLabel"),
        streakValue: t("rewards.streakDays", { days: stats.bestStreak }),
        badgesLabel: t("rewards.badgesTitle"),
        badgesValue: `${earnedCount}/${badges.length}`,
        slogan: t("app.slogan"),
      }, t("rewards.shareSummaryText", { rank: t(`rewards.rank.${rank.current.id}` as MessageKey), n: journey.arrivals.length, cities: firstByCity.size }));
    } finally {
      setSharingSummary(false);
    }
  };

  const showPostcards = view === "postcards";
  const showPassport = view === "passport";
  const showLog = view === "log";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t("nav.journal")}</h1>
        </div>
        <div role="tablist" aria-label={t("nav.journal")} className="relative grid grid-cols-3 gap-1 rounded-2xl border border-line bg-card p-1 sm:w-96">
          <SlidingIndicator className="rounded-xl bg-ink" />
          {([
            ["postcards", "journal.viewPostcards"],
            ["passport", "journal.viewPassport"],
            ["log", "journal.viewLog"],
          ] as const).map(([id, key]) => (
            <button key={id} role="tab" aria-selected={view === id} onClick={() => { buzz(6); setView(id); }}
              className={`tap relative min-h-11 truncate rounded-xl px-2 text-sm font-semibold ${view === id ? "text-paper" : "text-ink-soft"}`}>
              {t(key)}
            </button>
          ))}
        </div>
      </header>

      {showPostcards && <Inbox showEmpty={false} />}
      {showPostcards && <CollectionBoard onOpen={setViewing} />}

      {showPassport && (
        <>
          <Passport />

          <section id="pilot-log" aria-labelledby="pilot-log-title" className="pilot-card overflow-hidden rounded-3xl border border-line p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black tracking-[0.22em] text-[#f2d9a0]">AIRMIND TRAVEL LOG</p>
                <h2 id="pilot-log-title" className="mt-1.5 text-xl font-bold sm:text-2xl">{t(`rewards.rank.${rank.current.id}` as MessageKey)}</h2>
                {rank.next ? (
                  <p className="mt-1 text-xs text-[#f4ecd8]/80 tabular">
                    {t("rewards.nextRank", { rank: t(`rewards.rank.${rank.next.id}` as MessageKey), n: rank.cardsToNext })}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-[#f2d9a0]">{t("rewards.maxRank")}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setShowManual(true)}
                  className="tap flex min-h-11 items-center gap-1.5 rounded-xl border border-white/25 px-3.5 text-xs font-semibold text-[#f4ecd8]">
                  ? {t("manual.tab.manual")}
                </button>
                <button type="button" disabled={sharingSummary} onClick={handleShareLog}
                  className="tap flex min-h-11 items-center gap-2 rounded-xl bg-[#f4ecd8] px-4 text-sm font-bold text-[#283152] disabled:opacity-50">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
                  {t("rewards.shareSummary")}
                </button>
              </div>
            </div>

            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-[#f2d9a0] transition-[width]" style={{ width: `${Math.max(4, rank.progress * 100)}%` }} />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-xs sm:grid-cols-4">
              <div>
                <span className="block text-[#f4ecd8]/70">{t("rewards.streakLabel")}</span>
                <b className="mt-0.5 block text-base tabular">{t("rewards.streakDays", { days: stats.currentStreak })}</b>
              </div>
              <div>
                <span className="block text-[#f4ecd8]/70">{t("rewards.bestStreak")}</span>
                <b className="mt-0.5 block text-base tabular">{t("rewards.streakDays", { days: stats.bestStreak })}</b>
              </div>
              <div>
                <span className="block text-[#f4ecd8]/70">{t("rewards.longestFlight")}</span>
                <b className="mt-0.5 block text-base tabular">{t("journal.minutesShort", { minutes: stats.longestSessionMin })}</b>
              </div>
              <div>
                <span className="block text-[#f4ecd8]/70">{t("rewards.nightFlights")}</span>
                <b className="mt-0.5 block text-base tabular">{fmt(stats.nightFlights)}</b>
              </div>
            </div>
          </section>

          <section aria-labelledby="badges-title" className="rounded-3xl border border-line bg-card p-5">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 id="badges-title" className="text-lg font-bold">{t("rewards.badgesTitle")} <span className="font-normal text-ink-soft tabular">{earnedCount}/{badges.length}</span></h2>
            </div>
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {shownBadges.map((b) => (
                <li key={b.id} className={`flex items-center gap-3 rounded-2xl border p-3.5 ${b.earned ? "badge-earned" : "border-line bg-paper/50"}`}>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-mono text-xs font-black ${b.earned ? "bg-accent text-paper" : "bg-paper-deep text-ink-soft"}`}>
                    {b.earned ? "★" : b.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">{t(`rewards.badge.${b.id}.name` as MessageKey)}</p>
                    <p className="truncate text-xs text-ink-soft">{t(`rewards.badge.${b.id}.desc` as MessageKey)}</p>
                    {!b.earned && (
                      <p className="mt-1 text-xs font-semibold text-ink-soft tabular">{fmt(b.current)} / {fmt(b.target)}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {(allBadges || shownBadges.length < badges.length) && <button type="button" aria-expanded={allBadges} onClick={() => { buzz(6); setAllBadges((v) => !v); }} className="tap mt-3 min-h-11 w-full rounded-xl border border-line bg-paper text-sm font-semibold text-ink-soft">{allBadges ? t("collection.showLess") : t("journal.allBadges", { n: badges.length })}</button>}
          </section>
        </>
      )}

      {showLog && (
        <>
          {[0, 1].some((b) => flightsIn(b) > 0) && (
            <section aria-label={t("recap.title")} className="flex flex-col gap-2">
              {[0, 1].map((b) => flightsIn(b) > 0 && <RecapCard key={b} now={now} back={b} onOpen={() => setRecap(b)} />)}
            </section>
          )}
          <CrewLogbook now={now} />
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-line bg-card p-4"><p className="text-xs text-ink-soft">{label}</p><p className="mt-1 text-xl font-bold tabular">{value}</p></div>
            ))}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-3xl border border-line bg-card p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">{t("rewards.rhythmTitle")}</h2>
                <span className="text-xs text-ink-soft tabular">{t("rewards.dailyGoalShort", { min: stats.dailyGoalMinutes })}</span>
              </div>
              <Postmarks days={stats.last28Days} label={t("rewards.rhythmTitle")} className="mx-auto mt-4 max-w-sm" />
              <p className="mt-3 text-xs text-ink-soft">{t("rewards.rhythmHint")}</p>
            </section>

            {state.ledger.length > 0 && (
              <section aria-labelledby="activity-stats-title" className="rounded-3xl border border-line bg-card p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="activity-stats-title" className="text-lg font-bold">{t("rewards.activityTitle")}</h2>
                  {stats.noteTotalCount > 0 && (
                    <span className="rounded-full bg-ok/15 px-3 py-0.5 text-xs font-semibold text-ok tabular">
                      ✓ {t("rewards.notesSummary", { done: fmt(stats.noteDoneCount), total: fmt(stats.noteTotalCount) })}
                    </span>
                  )}
                </div>
                {stats.activityBreakdown.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-soft">{t("rewards.activityEmpty")}</p>
                ) : (
                  <ul className="mt-4 grid gap-3">
                    {stats.activityBreakdown.slice(0, 6).map((a) => (
                      <li key={a.key} className="flex flex-col gap-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-semibold">{a.isPreset ? t(`timer.activity.${a.key}` as MessageKey) : a.key}</span>
                          <span className="shrink-0 text-xs text-ink-soft tabular">
                            {t("journal.minutesShort", { minutes: fmt(a.minutes) })} · {a.pct}%
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-paper-deep">
                          <div className="h-full rounded-full bg-sky" style={{ width: `${Math.max(4, a.pct)}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>

          <section>
            <h2 className="mb-3 text-lg font-bold">{t("journal.passes")} <span className="font-normal text-ink-soft tabular">{passes.length || ""}</span></h2>
            {passes.length === 0 ? <StateCard art="mailbox" title={t("ui.emptyLogTitle")} body={t("ui.emptyLogBody")}><Link href="/focus" className="tap cta flex min-h-12 items-center rounded-xl bg-accent px-6 font-bold text-paper">{t("home.startCta")}</Link></StateCard> : (
              <>
                <ul className="grid gap-4 lg:grid-cols-2">
                  {visiblePasses.map((p) => (
                    <li key={p.legIndex} className="offscreen-lazy">
                      <button type="button" data-pass={p.legIndex} data-cursor={t("ui.cursorOpen")} onClick={() => { buzz(8); setPassOpen(p.legIndex); }} className="tap block w-full">
                        <ArtImage job={passJob(p, state.settings.penName)} alt={`${name(getCity(p.fromId).name)} → ${name(getCity(p.toId).name)}`} />
                      </button>
                    </li>
                  ))}
                </ul>
                {passes.length > 2 && (
                  <button type="button" onClick={() => { buzz(6); setShowAllPasses((v) => !v); }}
                    className="tap mt-3 min-h-11 w-full rounded-xl border border-line bg-card text-sm font-semibold text-ink-soft">
                    {showAllPasses ? t("journal.showLessPasses") : t("journal.showMorePasses", { n: passes.length - 2 })}
                  </button>
                )}
              </>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-bold">{t("journal.sessions")} <span className="font-normal text-ink-soft tabular">{state.ledger.length || ""}</span></h2>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
              {[...state.ledger].reverse().slice(0, showAllSessions ? state.ledger.length : 5).map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-3 text-sm">
                  <span className="shrink-0">{date(s.completedAt, undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                  <span className="min-w-0 flex-1 truncate px-2 text-ink-soft">
                    {s.activity ? (["studying", "working", "reading", "programming", "writing", "personal", "custom"].includes(s.activity) ? t(`timer.activity.${s.activity}` as MessageKey) : s.activity) : ""}
                    {s.note && (
                      <button type="button" onClick={() => { buzz(8); dispatch({ type: "note-result", sessionId: s.id, done: !s.noteDone }); }}
                        aria-pressed={!!s.noteDone}
                        className={`ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${s.noteDone ? "bg-ok/15 text-ok" : "bg-paper-deep text-ink hover:bg-line/50"}`}>
                        {s.noteDone ? "✓" : s.noteDone === false ? "↻" : "○"} {s.note}
                      </button>
                    )}
                  </span>
                  <span className="shrink-0 font-semibold tabular">{t("journal.minutesShort", { minutes: Math.round(s.focusedMs / 60000) })}</span>
                  {s.log?.trim() && <p className="w-full break-words font-semibold">{s.log.trim()}</p>}
                </li>
              ))}
              {state.ledger.length === 0 && <li className="px-4 py-3 text-sm text-ink-soft">{t("journal.empty")}</li>}
            </ul>
            {state.ledger.length > 5 && (
              <button type="button" onClick={() => { buzz(6); setShowAllSessions((v) => !v); }}
                className="tap mt-3 min-h-11 w-full rounded-xl border border-line bg-card text-sm font-semibold text-ink-soft">
                {showAllSessions ? t("journal.showLessSessions") : t("journal.showMoreSessions", { n: state.ledger.length - 5 })}
              </button>
            )}
          </section>
        </>
      )}

      <RecapSheet open={recap !== null} back={recap ?? 0} now={now} onClose={() => setRecap(null)} />
      <PassViewer pass={openPass ? passJob(openPass, state.settings.penName) : null} card={openArrival ? postcardJob(openArrival, timeZone) : null} onClose={() => setPassOpen(null)} />
      <PostcardViewer arrival={viewing} onClose={() => setViewing(null)} />
      <HowItWorksSheet open={showManual} onClose={() => setShowManual(false)} initialTab="manual" />
    </div>
  );
}
