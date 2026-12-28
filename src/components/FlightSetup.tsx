"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCity } from "@/data";
import { blockMinutes, currentRate, isEstimated, paceOf } from "@/features/travel/time";
import { BREAK_MINUTES, CUSTOM_RANGE, PRESET_MINUTES, ceilMinutes, type ActivityId } from "@/features/focus/timer";
import { livePass } from "@/features/tickets/passes";
import { findExtendDestination, fitSessionMinutes } from "@/features/travel/next";
import { flightLeftMs, plannedSessionMs } from "@/store/state";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import type { MessageKey } from "@/i18n";
import { ArtImage } from "./ArtImage";
import { Briefing } from "./CrewFlight";
import { RecipientField } from "./Recipient";
import { LandingLog } from "./LandingLog";
import { mailJob } from "./MailCard";
import { passJob } from "./PostcardViewer";
import { LockScreenOptions } from "./LockScreenOptions";
import { NoteReview } from "./NoteReview";
import { Notice } from "./Notice";
import { DestinationPicker } from "./Pickers";
import { ReplyBanner } from "./ReplyBanner";
import { TogetherButton } from "./Together";
import { buzz, startSession } from "./session";

const ACTIVITIES: ActivityId[] = ["studying", "working", "reading", "programming", "writing", "personal", "custom"];

function Chip({ on, dim = false, children, onClick }: { on: boolean; dim?: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-sm font-semibold tabular transition-colors ${on ? "border-ink bg-ink text-paper" : dim ? "border-line/70 bg-card/60 text-ink-soft hover:border-ink" : "border-line bg-card text-ink hover:border-ink"}`}>
      {children}
    </button>
  );
}

const OPTION = "tap min-h-11 flex-1 whitespace-nowrap rounded-xl border border-line bg-card px-3 text-sm font-semibold aria-expanded:border-ink";

export function FlightSetup({ now, justFinished, onClearFinished }: { now: number; justFinished: boolean; onClearFinished: () => void }) {
  const { state, journey, dispatch, timeZone } = useApp();
  const { t, name } = useI18n();
  const [picked, setPicked] = useState<number | null>(null);
  const [custom, setCustom] = useState(() =>
    PRESET_MINUTES.includes(state.settings.defaultMinutes as (typeof PRESET_MINUTES)[number])
      ? ""
      : String(state.settings.defaultMinutes),
  );
  const [activity, setActivity] = useState<ActivityId>(state.settings.activity);
  const [customActivity, setCustomActivity] = useState(state.settings.customActivity ?? "");
  const [to, setTo] = useState(state.replyTo?.write ? state.replyTo.name : "");
  const [note, setNote] = useState(state.draftNote);
  // "change time or activity" elsewhere in the app lands here with the options already open
  const [toOpen, setToOpen] = useState(!!state.replyTo?.write);
  const router = useRouter();
  const [setupOpen, setSetupOpen] = useState(false);
  useEffect(() => { if (window.location.hash === "#setup") setSetupOpen(true); if (window.location.hash === "#to") setToOpen(true); }, []);

  useEffect(() => { if (state.draftNote) setNote(state.draftNote); }, [state.draftNote]);

  const landed = state.ledger.at(-1);
  const needsDestination = !journey?.currentLeg;
  const pace = paceOf(state.settings.speedMode), rate = currentRate(journey, pace);
  const leftMs = flightLeftMs(state);
  const leftMin = leftMs !== undefined ? ceilMinutes(leftMs) : undefined;

  const minutes = picked ?? fitSessionMinutes(state.settings.defaultMinutes, leftMs);
  const chosen = custom ? Number(custom) : minutes;
  const valid = Number.isFinite(chosen) && chosen >= CUSTOM_RANGE.min && chosen <= CUSTOM_RANGE.max;
  const plannedRun = valid ? plannedSessionMs(state, chosen) : null;
  const actualMin = plannedRun ? ceilMinutes(plannedRun.ms) : null;
  const finalStop = pace === "real" ? journey?.currentLeg?.toId : state.plan?.stops.at(-1);
  const landing = plannedRun?.capped && finalStop ? { ms: plannedRun.ms, city: name(getCity(finalStop).name) } : null;

  const leg = journey?.currentLeg;
  const preview = leg && state.plan ? livePass(state.plan, state.ledger, timeZone, { startedAt: now, elapsedMinutes: 0, kmPerMinute: rate, seatPref: state.settings.seatPref }) : null;
  const showFinishChip = leftMin !== undefined && leftMin >= CUSTOM_RANGE.min && leftMin <= CUSTOM_RANGE.max && !PRESET_MINUTES.includes(leftMin as (typeof PRESET_MINUTES)[number]);
  const selectedTooLong = valid && leftMin !== undefined && chosen > leftMin;
  // the usual lengths that fit before landing; anything else can be typed
  const chips = [...new Set([15, 25, 45, 60, state.settings.defaultMinutes])].sort((a, b) => a - b).filter((m) => leftMin === undefined || m <= leftMin);
  const extendPlan = selectedTooLong ? findExtendDestination(state.plan ?? null, journey, chosen, pace) : null;

  // a short hop would cut the chosen time: offer to fly on, without having to open the options first
  const extendCard = selectedTooLong && leftMin !== undefined && chosen - leftMin >= 5 && landing && extendPlan && (
    <div className="flex flex-col gap-2 rounded-2xl bg-paper px-4 py-3 text-sm text-ink-soft tabular" data-extend="">
      <p>{t("focus.cappedNote", { chosen, actual: actualMin ?? chosen, city: landing.city })}</p>
      <button type="button" onClick={() => { buzz(10); dispatch({ type: "extend-destination", cityId: extendPlan.cityId, now: Date.now() }); }}
        className="tap min-h-11 self-start rounded-xl border border-accent/40 bg-accent/10 px-3 font-semibold text-accent">
        + {t("focus.extendRoute", { city: name(getCity(extendPlan.cityId).name), chosen })}
      </button>
    </div>
  );

  const recentNotes: string[] = [];
  const seenNotes = new Set<string>();
  for (let i = state.ledger.length - 1; i >= 0 && recentNotes.length < 3; i--) {
    const n = state.ledger[i]?.note?.trim();
    if (n && !seenNotes.has(n)) { seenNotes.add(n); recentNotes.push(n); }
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-5 wideland:max-w-none">
      <Notice />
      {!state.replyTo?.write && <ReplyBanner />}
      <NoteReview />
      {justFinished && !state.pendingArrivals.length && (
        <div className="rise flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
          <p className="flex-1 font-semibold">✓ {t("focus.done")}
            {state.ledger.at(-1)?.nonstop && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#f6e7b8] px-2.5 py-0.5 text-xs font-bold text-[#6b5210]" data-nonstop="">✦ {t("flight.nonstop")}</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {BREAK_MINUTES.map((m) => (
              <button key={m} onClick={() => { onClearFinished(); startSession(dispatch, state.settings, { minutes: m, activity, kind: "break" }); }}
                className="min-h-11 rounded-xl border border-ink px-4 text-sm font-semibold">{t("focus.takeBreak", { minutes: m })}</button>
            ))}
          </div>
          {landed && <LandingLog key={landed.id} sessionId={landed.id} className="border-t border-line pt-3" />}
        </div>
      )}

      {needsDestination || !leg ? (
        <>
          {!!journey?.arrivals.length && <p className="text-lg font-semibold">{t("home.arrivedAll", { city: name(getCity(journey.lastCityId).name) })}</p>}
          <DestinationPicker />
        </>
      ) : (
        <div className="airmail grid gap-5 rounded-3xl border border-line bg-card p-4 pt-6 sm:p-6 sm:pt-8 wideland:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] wideland:gap-8 short:gap-5 short:p-4 short:pt-5">
          {/* what you are working towards */}
          <div className="flex flex-col gap-3" data-tilt="">
            {state.settings.seatPref === "crew" && preview
              ? <ArtImage eager job={passJob(preview, state.settings.penName)} alt={`${name(getCity(preview.fromId).name)} → ${name(getCity(preview.toId).name)}`} />
              : <div className="overflow-hidden rounded-lg shadow-md max-sm:portrait:aspect-[2.1]"><ArtImage eager job={mailJob({ cityId: leg.toId, fromId: leg.fromId, arrivedAt: Math.ceil((now + (leg.remainingKm / rate) * 60_000) / 3_600_000) * 3_600_000, focusMinutes: ceilMinutes((leg.legKm / rate) * 60_000) })} alt={t("home.firstCardTitle", { city: name(getCity(leg.toId).name) })} /></div>}
            <div className="flex items-center gap-3">
              <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-paper-deep" role="progressbar" aria-label={t("home.nextDestination", { city: name(getCity(leg.toId).name) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(leg.progress * 100)}><div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, leg.progress * 100)}%` }} /></div>
              <Link href="/map#change" className="tap flex min-h-11 shrink-0 items-center text-sm font-semibold text-ink-soft underline underline-offset-4">{t("home.changeDest")}</Link>
            </div>
            {pace === "real" && <p className="-mt-2 text-sm text-ink-soft" data-real-time="">{t(isEstimated(leg.fromId, leg.toId) ? "speed.estimated" : "speed.scheduled", { from: name(getCity(leg.fromId).name), to: name(getCity(leg.toId).name), time: t("timer.duration", { count: blockMinutes(leg.fromId, leg.toId) }) })}</p>}
          </div>

          {/* how long, what for, go */}
          <div className="flex min-w-0 flex-col justify-center gap-4">
            <fieldset>
              <legend className="mb-2 font-bold">{t("focus.howLong")}</legend>
              <div className="flex flex-wrap gap-2">
                {leftMin !== undefined && !custom && plannedRun?.capped && <Chip on onClick={() => { setCustom(""); setPicked(leftMin); }}>{t("focus.exactLandChip", { time: t("timer.duration", { count: leftMin }) })}</Chip>}
                {!(!custom && plannedRun?.capped) && showFinishChip && !chips.includes(leftMin!) && <Chip on={false} onClick={() => { setCustom(""); setPicked(leftMin!); }}>{t("focus.exactLandChip", { time: t("timer.duration", { count: leftMin! }) })}</Chip>}
                {chips.map((m) => <Chip key={m} on={!custom && chosen === m && !plannedRun?.capped} onClick={() => { setCustom(""); setPicked(m); }}>{t("timer.duration", { count: m })}</Chip>)}
                <input inputMode="numeric" pattern="[0-9]*" aria-label={t("focus.customMinutes")} placeholder={t("timer.custom")} value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  className={`min-h-11 w-24 rounded-full border px-4 text-sm tabular ${custom ? "border-ink" : "border-line"} bg-card`} />
              </div>
              {custom && !valid && <p className="mt-2 text-sm font-semibold text-accent">{t("focus.customMinutes")}</p>}
            </fieldset>

            {extendCard}

            <label className="flex flex-col gap-2">
              <span className="font-bold">{t("note.label")}</span>
              <input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder={t("note.placeholder")} enterKeyHint="done"
                className="min-h-12 w-full rounded-xl border border-line bg-paper/60 px-4" />
              {state.draftNote && note === state.draftNote && <span className="text-xs text-ink-soft">{t("note.carried")}</span>}
            </label>
            {recentNotes.some((n) => n !== note.trim()) && (
              <div className="-mt-2 flex flex-wrap gap-1.5">
                {recentNotes.filter((n) => n !== note.trim()).map((n) => (
                  <button key={n} type="button" onClick={() => { buzz(6); setNote(n); }} className="tap min-h-9 max-w-full truncate rounded-full border border-line bg-card px-3 text-xs font-medium text-ink-soft hover:border-ink hover:text-ink">{n}</button>
                ))}
              </div>
            )}

            {state.settings.seatPref === "crew" && <Briefing hasTask={note.trim() !== ""} />}

            <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-10 sm:not-short:static short:bottom-2">
              <button disabled={!valid} onClick={() => {
                onClearFinished();
                buzz(20);
                startSession(dispatch, state.settings, {
                  minutes: chosen, activity, customActivity: activity === "custom" ? customActivity.trim() : undefined,
                  remember: valid && (Boolean(custom) || (picked !== null && !plannedRun?.capped)), rememberActivity: true, note,
                });
                setNote("");
                router.push("/focus");
              }} data-magnetic="" aria-describedby={valid ? undefined : "start-why"} className="cta min-h-15 w-full rounded-2xl bg-accent px-4 text-lg font-bold text-paper disabled:opacity-40">
                {!valid || actualMin === null ? t("timer.start") : t("focus.startFor", { time: t("timer.duration", { count: actualMin }) })}
              </button>
            </div>
            {!valid && <p id="start-why" className="-mt-2 text-center text-xs font-semibold text-ink-soft">{t("ui.whyMinutes")}</p>}

            {/* everything else stays one tap away */}
            <div className="flex flex-wrap gap-2">
              {(!state.replyTo || state.replyTo.write) && <button type="button" data-to-open="" aria-expanded={toOpen} onClick={() => { buzz(6); setToOpen((o) => !o); }} className={OPTION}>{to.trim() ? t("to.onCard", { name: to.trim() }) : t("to.short")}</button>}
              {valid && plannedRun && <TogetherButton className={OPTION} lands={plannedRun.capped} ms={plannedRun.ms} note={note} onWaiting={() => setNote("")} />}
              <button type="button" data-setup-open="" aria-expanded={setupOpen} aria-controls="focus-setup" onClick={() => { buzz(6); setSetupOpen((o) => !o); }} className={OPTION}>{t("focus.activitySound")}</button>
            </div>
            {toOpen && (!state.replyTo || state.replyTo.write) && <div className="rise"><RecipientField focusHash value={to} onChange={(v) => { setTo(v); dispatch({ type: "write-to", name: v }); }} /></div>}
            {setupOpen && (
              <div id="focus-setup" className="rise flex flex-col gap-5 border-t border-line pt-4">
                <fieldset>
                  <legend className="mb-2 text-sm font-bold">{t("focus.activityLabel")}</legend>
                  <div className="flex flex-wrap gap-2">{ACTIVITIES.map((a) => <Chip key={a} on={activity === a} onClick={() => setActivity(a)}>{t(`timer.activity.${a}` as MessageKey)}</Chip>)}</div>
                  {activity === "custom" && <input value={customActivity} maxLength={30} onChange={(e) => setCustomActivity(e.target.value)} placeholder={t("focus.customActivity")} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-card px-4" />}
                </fieldset>
                <LockScreenOptions />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
