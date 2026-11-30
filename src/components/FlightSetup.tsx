"use client";
import { useEffect, useState } from "react";
import { getCity } from "@/data";
import { rateOf } from "@/config/travel";
import { BREAK_MINUTES, CUSTOM_RANGE, PRESET_MINUTES, ceilMinutes, type ActivityId } from "@/features/focus/timer";
import { livePass } from "@/features/tickets/passes";
import { fitSessionMinutes } from "@/features/travel/next";
import { flightLeftMs, plannedSessionMs } from "@/store/state";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import type { MessageKey } from "@/i18n";
import { ArtImage } from "./ArtImage";
import { LockScreenOptions } from "./LockScreenOptions";
import { NoteReview } from "./NoteReview";
import { Notice } from "./Notice";
import { DestinationPicker } from "./Pickers";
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

export function FlightSetup({ now, justFinished, onClearFinished }: { now: number; justFinished: boolean; onClearFinished: () => void }) {
  const { state, journey, dispatch, timeZone } = useApp();
  const { t, name, fmt } = useI18n();
  const [picked, setPicked] = useState<number | null>(null);
  const [custom, setCustom] = useState("");
  const [activity, setActivity] = useState<ActivityId>(state.settings.activity);
  const [customActivity, setCustomActivity] = useState("");
  const [note, setNote] = useState(state.draftNote);
  const [setupOpen, setSetupOpen] = useState(false);

  useEffect(() => { if (state.draftNote) setNote(state.draftNote); }, [state.draftNote]);

  const needsDestination = !journey?.currentLeg;
  const rate = rateOf(state.settings.speedMode);
  const leftMs = flightLeftMs(state);
  const leftMin = leftMs !== undefined ? ceilMinutes(leftMs) : undefined;

  const minutes = picked ?? fitSessionMinutes(state.settings.defaultMinutes, leftMs);
  const chosen = custom ? Number(custom) : minutes;
  const valid = Number.isFinite(chosen) && chosen >= CUSTOM_RANGE.min && chosen <= CUSTOM_RANGE.max;
  const plannedRun = valid ? plannedSessionMs(state, chosen) : null;
  const actualMin = plannedRun ? ceilMinutes(plannedRun.ms) : null;
  const finalStop = state.plan?.stops.at(-1);
  const landing = plannedRun?.capped && finalStop ? { ms: plannedRun.ms, city: name(getCity(finalStop).name) } : null;

  const leg = journey?.currentLeg;
  const preview = leg && state.plan ? livePass(state.plan, state.ledger, timeZone, { startedAt: now, elapsedMinutes: 0, kmPerMinute: rate }) : null;
  const estKm = plannedRun ? Math.round((plannedRun.ms / 60_000) * rate) : 0;
  const legAfterPct = leg && estKm > 0 ? Math.min(100, Math.round(((leg.travelledKm + estKm) / leg.legKm) * 100)) : 0;
  const showFinishChip = leftMin !== undefined && leftMin >= CUSTOM_RANGE.min && leftMin <= CUSTOM_RANGE.max && !PRESET_MINUTES.includes(leftMin as (typeof PRESET_MINUTES)[number]);
  const selectedTooLong = valid && leftMin !== undefined && chosen > leftMin;
  const activityLabel = activity === "custom" ? customActivity.trim() || t("timer.activity.custom") : t(`timer.activity.${activity}` as MessageKey);

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-5 wideland:max-w-5xl">
      <Notice />
      <NoteReview />
      {justFinished && !state.pendingArrivals.length && (
        <div className="rise flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 sm:flex-row sm:items-center">
          <p className="flex-1 font-semibold">✓ {t("focus.done")}
            {state.ledger.at(-1)?.nonstop && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#f6e7b8] px-2.5 py-0.5 text-xs font-bold text-[#6b5210]" data-nonstop="">✦ {t("flight.nonstop")}</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {BREAK_MINUTES.map((m) => (
              <button key={m} onClick={() => { onClearFinished(); startSession(dispatch, state.settings, { minutes: m, activity, kind: "break" }); }}
                className="min-h-11 rounded-xl border border-ink px-4 text-sm font-semibold">{t("focus.takeBreak", { minutes: m })}</button>
            ))}
          </div>
        </div>
      )}

      {needsDestination ? <DestinationPicker /> : (
        <div className="flex flex-col gap-5 wideland:grid wideland:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] wideland:items-start wideland:gap-6">
          <div className="flex flex-col gap-4">
            {preview && <ArtImage eager job={{ kind: "pass", input: preview }} alt={`${name(getCity(preview.fromId).name)} → ${name(getCity(preview.toId).name)}`} />}
            {!landing && leg && (
              <p className="rounded-xl bg-paper-deep/60 px-4 py-3 text-sm text-ink-soft" role="note">
                {t("focus.flightHint", { city: name(getCity(leg.toId).name), km: fmt(Math.round(leg.remainingKm)), rate })}
              </p>
            )}
            {landing && <p className="rounded-xl bg-paper-deep/60 px-4 py-3 text-sm text-ink-soft" role="note">{t("focus.landsHint", { city: landing.city, time: t("timer.duration", { count: ceilMinutes(landing.ms) }) })}</p>}
          </div>

          <div className="flex flex-col gap-4">
            {/* Unified summary bar: Duration · Activity · Flight impact */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-2.5">
              <div className="min-w-0">
                <p className="font-semibold tabular" data-setup-summary="">
                  {t("focus.setupSummary", { minutes: !valid || actualMin === null ? "—" : t("timer.duration", { count: actualMin }), activity: activityLabel })}
                  {landing && <span className="font-normal text-ink-soft"> · {t("focus.untilLanding", { city: landing.city })}</span>}
                </p>
                {valid && actualMin !== null && (
                  <p className="text-xs text-ink-soft tabular">
                    {t(`speed.${state.settings.speedMode}.name`)} ({rate} km/min) · +{fmt(estKm)} km{!landing && leg ? ` (${legAfterPct}%)` : ""}
                  </p>
                )}
              </div>
              <button type="button" aria-expanded={setupOpen} aria-controls="focus-setup" onClick={() => setSetupOpen((o) => !o)}
                className="tap -mr-2 min-h-11 shrink-0 px-2 text-sm font-semibold text-ink-soft underline underline-offset-4">{setupOpen ? t("focus.setupDone") : t("focus.setupChange")}</button>
            </div>

            {setupOpen && (
              <div id="focus-setup" className="rise flex flex-col gap-5 rounded-2xl border border-line bg-card/50 p-4">
                {/* 1. Flight Plan: Speed Mode + Duration coupled together */}
                <div className="flex flex-col gap-4 border-b border-line pb-4">
                  <fieldset>
                    <legend className="mb-2 text-sm font-bold">{t("speed.label")}</legend>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("speed.label")}>
                      {(["express", "real"] as const).map((m) => (
                        <button key={m} type="button" role="radio" aria-checked={state.settings.speedMode === m}
                          onClick={() => { buzz(6); setPicked(null); setCustom(""); dispatch({ type: "settings", patch: { speedMode: m } }); }}
                          className={`tap rounded-xl border px-3 py-2 text-left text-xs transition-colors ${state.settings.speedMode === m ? "border-ink bg-ink text-paper" : "border-line bg-card text-ink"}`}>
                          <b className="block text-sm">{t(`speed.${m}.name`)}</b>
                          <span className={state.settings.speedMode === m ? "text-paper/80" : "text-ink-soft"}>{t(`speed.${m}.short`)}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend className="mb-2 text-sm font-bold">{t("focus.duration")}</legend>
                    <div className="flex flex-wrap gap-2">
                      {showFinishChip && (
                        <Chip on={!custom && actualMin === leftMin && (picked === leftMin || picked === null || chosen > leftMin)} onClick={() => { setCustom(""); setPicked(leftMin); }}>
                          ✈ {t("focus.exactLandChip", { time: t("timer.duration", { count: leftMin }) })}
                        </Chip>
                      )}
                      {PRESET_MINUTES.map((m) => (
                        <Chip key={m} on={!custom && chosen === m} dim={leftMin !== undefined && m > leftMin} onClick={() => { setCustom(""); setPicked(m); }}>
                          {t("timer.duration", { count: m })}
                        </Chip>
                      ))}
                      <label className="flex items-center gap-2">
                        <span className="sr-only">{t("focus.customMinutes")}</span>
                        <input inputMode="numeric" pattern="[0-9]*" placeholder={t("timer.custom")} value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 3))}
                          className={`min-h-11 w-28 rounded-full border px-4 text-sm tabular ${custom ? "border-ink" : "border-line"} bg-card`} aria-describedby="custom-hint" />
                      </label>
                    </div>
                    {custom && !valid && <p id="custom-hint" className="mt-2 text-sm text-accent">{t("focus.customMinutes")}</p>}
                    {valid && actualMin !== null && (
                      <p className="mt-2.5 rounded-xl bg-paper px-3 py-2 text-xs text-ink-soft tabular">
                        {selectedTooLong && landing
                          ? t("focus.cappedNote", { chosen, actual: actualMin, city: landing.city })
                          : landing
                            ? t("focus.exactNote", { actual: actualMin, km: fmt(estKm), city: landing.city })
                            : t("focus.partialNote", { actual: actualMin, km: fmt(estKm), pct: legAfterPct })}
                      </p>
                    )}
                  </fieldset>
                </div>

                {/* 2. Focus Subject: What you're focusing on */}
                <fieldset>
                  <legend className="mb-2 text-sm font-bold">{t("focus.activityLabel")}</legend>
                  <div className="flex flex-wrap gap-2">
                    {ACTIVITIES.map((a) => <Chip key={a} on={activity === a} onClick={() => setActivity(a)}>{t(`timer.activity.${a}` as MessageKey)}</Chip>)}
                  </div>
                  {activity === "custom" && (
                    <input value={customActivity} maxLength={30} onChange={(e) => setCustomActivity(e.target.value)} placeholder={t("focus.customActivity")}
                      className="mt-2 min-h-11 w-full rounded-xl border border-line bg-card px-4" />
                  )}
                </fieldset>

                {/* 3. Lock Screen & Sound */}
                <LockScreenOptions collapsible />
              </div>
            )}

            <label className="flex flex-col gap-2">
              <span className="text-sm font-bold">{t("note.label")}</span>
              <input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder={t("note.placeholder")} enterKeyHint="done"
                className="min-h-12 w-full rounded-xl border border-line bg-card px-4" />
              {state.draftNote && note === state.draftNote && <span className="text-xs text-ink-soft">↻ {t("note.carried")}</span>}
            </label>

            {/* Quick sound opt-in toggle right on the launchpad */}
            <button type="button" aria-pressed={state.settings.cabinSound} aria-label={t("focus.cabinToggleAria")}
              onClick={() => { buzz(8); dispatch({ type: "settings", patch: { cabinSound: !state.settings.cabinSound } }); }}
              className={`tap flex min-h-11 items-center justify-between gap-3 rounded-xl border px-4 text-sm font-semibold ${state.settings.cabinSound ? "border-ink bg-ink/5 text-ink" : "border-line bg-card text-ink-soft"}`}>
              <span className="flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  {state.settings.cabinSound ? <path d="M15.54 8.46a5 5 0 0 1 0 7.07" /> : <line x1="22" y1="9" x2="16" y2="15" />}
                </svg>
                {t("focus.cabinAudioLabel")}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${state.settings.cabinSound ? "bg-ink text-paper" : "bg-paper-deep text-ink-soft"}`}>
                {state.settings.cabinSound ? t("common.on") : t("common.off")}
              </span>
            </button>

            {/* the start button stays in reach of the thumb, above the tab bar */}
            <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 bg-gradient-to-t from-paper via-paper to-transparent px-4 pb-2 pt-4 sm:bottom-0 sm:not-short:static sm:not-short:mx-0 sm:not-short:bg-none sm:not-short:p-0 short:pt-2">
              <button disabled={!valid} onClick={() => {
                onClearFinished();
                buzz(20);
                startSession(dispatch, state.settings, { minutes: chosen, activity, customActivity: activity === "custom" ? customActivity.trim() : undefined, remember: !custom && picked !== null, note });
                setNote("");
              }} className="min-h-16 w-full rounded-2xl bg-accent text-lg font-bold text-paper shadow-lg disabled:opacity-40">
                {t("timer.start")} · {!valid ? "—" : landing ? t("timer.landsIn", { city: landing.city, time: t("timer.duration", { count: ceilMinutes(landing.ms) }) }) : t("timer.duration", { count: chosen })}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
