"use client";
import { useCallback, useEffect, useState } from "react";
import { getCity } from "@/data";
import { ceilMinutes, elapsedMs, expectedEndAt, formatClock, isPaused, remainingMs, type ActiveSession } from "@/features/focus/timer";
import { livePass } from "@/features/tickets/passes";
import { localClock } from "@/features/travel/localTime";
import type { PostcardJob } from "@/features/art/jobs";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import type { MessageKey } from "@/i18n";
import { PhasePanel } from "./CrewFlight";
import { ConfirmSheet } from "./ConfirmSheet";
import { PlayPauseIcon, SwapIcon } from "./MorphIcon";
import { PixelText } from "./PixelText";
import { TakeoffOverlay } from "./Takeoff";
import { INVITE_MIN_MS, InviteButton } from "./Together";
import { TimerRing } from "./TimerRing";
import { toggleMini, useMiniSupported, useMiniWindow } from "./MiniTimer";
import { useBigView } from "./bigView";
import { WindowView } from "./WindowView";
import { cabin } from "./cabin";
import { useWakeLock } from "./hooks";
import { buzz } from "./session";
import { toast } from "./toast";

const SoundIcon = ({ on }: { on: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />{on ? <path d="M15.54 8.46a5 5 0 0 1 0 7.07M18.4 5.6a9 9 0 0 1 0 12.8" /> : <path d="M23 9l-6 6M17 9l6 6" />}
  </svg>
);

/**
 * Calm, distraction-free active cockpit: sky window, crisp clock, essential pause/finish controls,
 * and one comfort bar for ambient cabin sound + lights-off dimming.
 */
export function ActiveFlight({ active, now, onJustFinished }: { active: ActiveSession; now: number; onJustFinished: () => void }) {
  const { state, journey, dispatch, timeZone } = useApp();
  const { t, name, fmt } = useI18n();
  const [confirm, setConfirm] = useState<null | "finish" | "cancel">(null);
  const closeConfirm = useCallback(() => setConfirm(null), []);
  const [wakeUntil, setWakeUntil] = useState(0);
  const [manualCalm, setManualCalm] = useState(false);

  const [big, toggleBig] = useBigView();
  const mini = useMiniWindow(), miniOk = useMiniSupported();

  const paused = isPaused(active);
  const autoCalm = active.kind === "focus" && !paused && elapsedMs(active, now) > 60_000;
  const calm = active.kind === "focus" && !paused && !confirm && (manualCalm || autoCalm) && now > wakeUntil;

  useEffect(() => {
    const root = document.documentElement;
    if (calm) root.dataset.calm = ""; else delete root.dataset.calm;
    return () => { delete root.dataset.calm; };
  }, [calm]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.calmFx = "";
    return () => { delete root.dataset.calmFx; };
  }, []);

  const togglePause = useCallback(() => {
    buzz(15);
    if (active.pausedAt) {
      dispatch({ type: "resume", now: Date.now() });
      if (state.settings.cabinSound && active.kind === "focus") cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
    } else {
      setManualCalm(false);
      dispatch({ type: "pause", now: Date.now() });
    }
  }, [active.pausedAt, active.kind, state.settings.cabinSound, state.settings.cabinVolume, state.settings.cabinMode, dispatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const act = e.code === "Space" ? togglePause : e.code === "KeyF" ? toggleBig : e.code === "KeyM" && miniOk ? toggleMini : null;
      if (!act || e.repeat || confirm || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && el !== document.body && (e.code === "Space" ? /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/ : /^(INPUT|TEXTAREA|SELECT)$/).test(el.tagName)) return;
      e.preventDefault();
      void act();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePause, toggleBig, miniOk, confirm]);

  useWakeLock(!paused && state.settings.wakeLock);

  const remaining = remainingMs(active, now);
  const elapsedMin = elapsedMs(active, now) / 60000;
  const pass = active.kind === "focus" && state.plan
    ? livePass(state.plan, state.ledger, timeZone, { startedAt: active.startedAt, elapsedMinutes: elapsedMin, kmPerMinute: active.kmPerMinute, seatPref: state.settings.seatPref })
    : null;
  const crewMode = state.settings.seatPref === "crew";
  const label = active.kind === "break"
    ? t(crewMode ? "crew.rest" : "focus.onBreak")
    : t("focus.focusing", { activity: active.activity === "custom" && active.customActivity ? active.customActivity : t(`timer.activity.${active.activity}` as MessageKey) });

  const leg = journey?.currentLeg;
  const legFlownKm = leg ? Math.min(leg.legKm, leg.travelledKm + elapsedMin * active.kmPerMinute) : 0;
  const flightProgress = active.kind === "focus" && leg ? Math.min(1, legFlownKm / leg.legKm) : 0;
  const windowDest: PostcardJob | null = active.kind === "focus" && leg
    ? { kind: "postcard", cityId: leg.toId, fromId: leg.fromId, arrivedAt: Date.UTC(2026, 0, 1), focusMinutesAtArrival: 0, timeZone }
    : null;
  // one 24-hour format on the whole line, like an airport board (the old line mixed "15:43" with "오후 03:50")
  const landsClock = localClock(expectedEndAt(active, now), timeZone);
  const crew = crewMode;
  const soundOn = state.settings.cabinSound;

  // Top of descent (crew mode): ten minutes out, the hi-lo chime and the call crews know — once per flight,
  // and only on flights long enough to have a cruise (15 min or more).
  const descending = crewMode && active.kind === "focus" && active.plannedMs >= 15 * 60_000 && remaining > 0 && remaining <= 10 * 60_000;
  useEffect(() => {
    if (!descending || paused) return;
    const key = `wm.tod.${active.id}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* private mode: may repeat */ }
    if (state.settings.cabinSound) cabin.descentChime();
    buzz([30, 120, 30]);
    toast(t("crew.descent"));
  }, [descending, paused, active.id, state.settings.cabinSound, t]);

  const toggleSound = () => {
    const next = !soundOn;
    buzz(10);
    dispatch({ type: "settings", patch: { cabinSound: next } });
    if (next && !paused && active.kind === "focus") cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
    if (!next) cabin.stop();
  };

  const wake = () => {
    setManualCalm(false);
    setWakeUntil(Date.now() + 8000);
  };

  return (
    <section
      onPointerDown={wake}
      onFocusCapture={wake}
      onKeyDown={wake}
      className={`flight ${calm ? "is-calm" : ""} mx-auto flex max-w-md flex-col items-center gap-5 pt-4 text-center sm:pt-8`}
    >
      {active.kind === "focus" && pass && state.plan && (
        <TakeoffOverlay crew={crewMode} sessionId={active.id} startedAt={active.startedAt} city={name(getCity(state.settings.speedMode === "real" ? pass.toId : state.plan.stops.at(-1) ?? pass.toId).name)} time={t("timer.duration", { count: ceilMinutes(active.plannedMs) })} />
      )}

      <div className="calm-fade flex flex-col items-center gap-1">
        <p className="text-sm font-semibold text-ink-soft">{paused ? t("focus.paused") : label}</p>
        {pass && (
          <>
            <p className="text-xs text-ink-soft tabular">
              {name(getCity(pass.fromId).name)} → {name(getCity(pass.toId).name)} · {t("companion.lands", { time: landsClock })}
              {leg && <> · {fmt(Math.round(legFlownKm))}/{fmt(Math.round(leg.legKm))} km</>}
            </p>
            <p className="text-xs text-ink-soft/80 tabular" data-local-time="">
              {t("focus.localTime", { city: name(getCity(pass.toId).name), time: localClock(now, getCity(pass.toId).tz) })}
              {crew && <> · <span data-zulu="">{localClock(now, "UTC")}Z</span></>}
            </p>
          </>
        )}
      </div>

      {active.together && <p className="calm-note max-w-xs text-sm font-semibold" data-together="">{active.together.name ? t(active.together.same ? "fly.withSame" : "fly.withOwn", { name: active.together.name }) : t("fly.withFriends")}</p>}
      {active.kind === "focus" && !active.together?.name && state.replyTo?.name && <p className="calm-note max-w-xs text-sm font-semibold" data-flying-to="">{t("to.flying", { name: state.replyTo.name })}</p>}
      {active.note && <p className="calm-note max-w-xs rounded-full bg-paper-deep/70 px-4 py-1.5 text-sm font-semibold">{t("note.onboard", { note: active.note })}</p>}

      <div className="flight-window calm-dim relative aspect-square w-[min(74vw,20rem)] sm:[@media(min-height:561px)]:w-[clamp(12rem,calc(100dvh-32.75rem),26rem)] short:w-[min(32vw,calc(100dvh-9.5rem))]">
        <WindowView progress={flightProgress} paused={paused} now={now} destination={windowDest} skyZone={leg ? getCity(leg.toId).tz : undefined} calm={calm} />
        <TimerRing progress={elapsedMs(active, now) / active.plannedMs} paused={paused} kind={active.kind} />
      </div>

      <p data-long={remaining >= 3_600_000 ? "" : undefined} className={`flight-clock tabular -mt-1 font-bold tracking-tight ${remaining >= 3_600_000 ? "text-5xl sm:text-6xl" : "text-6xl sm:text-7xl"} ${paused ? "opacity-60" : ""}`} role="timer" aria-live="off" aria-label={t("timer.remaining", { time: formatClock(remaining) })}>
        <PixelText text={formatClock(remaining)} height="0.86em" /><span className="sr-only">{formatClock(remaining)}</span>
      </p>
      {crewMode && active.kind === "focus" && <PhasePanel elapsedMs={elapsedMs(active, now)} plannedMs={active.plannedMs} now={now} landsAt={expectedEndAt(active, now)} />}
      <p className={crewMode ? "calm-hint text-xs text-ink-soft" : "calm-hint -mt-3 text-xs text-ink-soft"} aria-hidden="true">{t("focus.calmHint")}</p>

      <div className="calm-fade flex w-full flex-col items-center gap-3.5">
        <div className="grid w-full grid-cols-2 gap-2">
          <button onClick={togglePause} className="flex min-h-14 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-ink px-2 font-semibold text-paper">
            <PlayPauseIcon paused={paused} />{paused ? t("timer.resume") : t("timer.pause")}
          </button>
          <button onClick={() => { if (active.kind === "break") dispatch({ type: "finish", now: Date.now() }); else setConfirm("finish"); }}
            className="min-h-14 whitespace-nowrap rounded-2xl border border-ink px-2 font-semibold">
            {t("timer.complete")}
          </button>
        </div>

        {/* Single sleek sound + lights-off comfort bar */}
        {active.kind === "focus" && (
          <div className="flex w-full flex-col gap-2 rounded-2xl border border-line bg-card/80 p-3 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" aria-pressed={soundOn} aria-label={t("focus.cabinToggleAria")} onClick={toggleSound}
                className={`tap flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold ${soundOn ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"}`}>
                <SwapIcon done={soundOn} off={<SoundIcon on={false} />} on={<SoundIcon on />} />
                <span>{soundOn ? t("focus.cabinOn") : t("focus.cabinOff")}</span>
              </button>
              {!paused && (
                <button type="button" onClick={(e) => { e.stopPropagation(); buzz(8); setWakeUntil(0); setManualCalm(true); }}
                  className="tap flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-paper px-3 text-sm font-semibold text-ink">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                  <span>{t("focus.lightsOff")}</span>
                </button>
              )}
            </div>
            {soundOn && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("focus.cabinAudioLabel")}>
                  {(["jet", "night", "rain"] as const).map((m) => (
                    <button key={m} type="button" aria-pressed={state.settings.cabinMode === m}
                      onClick={() => { buzz(6); cabin.setMode(m); dispatch({ type: "settings", patch: { cabinMode: m } }); }}
                      className={`tap min-h-9 flex-1 rounded-lg border px-2 text-xs font-semibold ${state.settings.cabinMode === m ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft"}`}>
                      {t(`focus.sound.${m}`)}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 px-1">
                  <label htmlFor="active-cabin-vol" className="text-xs font-semibold text-ink-soft">{t("companion.volume")}</label>
                  <input id="active-cabin-vol" type="range" min={10} max={100} step={5} value={Math.round(state.settings.cabinVolume * 100)}
                    onChange={(e) => { const v = Number(e.target.value) / 100; cabin.setVolume(v); dispatch({ type: "settings", patch: { cabinVolume: v } }); }}
                    className="h-2 flex-1 cursor-pointer accent-[var(--color-accent)]" />
                  <span className="w-10 text-right text-xs font-semibold text-ink-soft tabular">{Math.round(state.settings.cabinVolume * 100)}%</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex w-full flex-wrap items-center justify-center gap-2">
          {miniOk && <button type="button" data-mini-toggle="" aria-pressed={!!mini} title={t("mini.hint")} onClick={() => { buzz(8); void toggleMini(); }} className="tap hidden min-h-11 items-center rounded-xl border border-line bg-card px-3 text-sm font-semibold sm:flex">{t(mini ? "mini.close" : "mini.open")}</button>}
          <button type="button" data-big-toggle="" aria-pressed={big} title={t("big.hint")} onClick={() => { buzz(8); toggleBig(); }} className="tap hidden min-h-11 items-center rounded-xl border border-line bg-card px-3 text-sm font-semibold sm:flex">{t(big ? "big.close" : "big.open")}</button>
          {active.kind === "focus" && !paused && remaining >= INVITE_MIN_MS && <InviteButton active={active} />}
          <button onClick={() => setConfirm("cancel")} className="min-h-11 px-3 text-sm font-semibold text-ink-soft underline underline-offset-4">
            {t("timer.cancel")}
          </button>
        </div>

        <ConfirmSheet open={confirm === "finish"} title={t("focus.finishTitle")}
          body={elapsedMs(active, now) < 60_000 ? t("focus.tooShort") : t("focus.finishConfirm", { minutes: Math.floor(elapsedMs(active, now) / 60000) })}
          confirmLabel={t("timer.complete")} cancelLabel={t("focus.keepGoing")} onCancel={closeConfirm}
          onConfirm={() => { setConfirm(null); dispatch({ type: "finish", now: Date.now() }); onJustFinished(); }} />
        <ConfirmSheet open={confirm === "cancel"} title={t("focus.cancelTitle")} body={t("focus.cancelConfirm")} destructive
          confirmLabel={t("focus.cancelSession")} cancelLabel={t("focus.keepGoing")} onCancel={closeConfirm}
          onConfirm={() => { setConfirm(null); dispatch({ type: "cancel", now: Date.now() }); }} />
      </div>
    </section>
  );
}
