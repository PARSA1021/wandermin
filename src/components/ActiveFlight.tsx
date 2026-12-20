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
import { ArtImage } from "./ArtImage";
import { ConfirmSheet } from "./ConfirmSheet";
import { LockScreenOptions } from "./LockScreenOptions";
import { PixelText } from "./PixelText";
import { TakeoffOverlay } from "./Takeoff";
import { WindowView } from "./WindowView";
import { cabin } from "./cabin";
import { useWakeLock } from "./hooks";
import { useIsTouchDevice } from "@/lib/platform";
import { buzz } from "./session";

/** Circular progress around the clock; a small plane rides the ring. */
export function TimerRing({ progress, paused, kind }: { progress: number; paused: boolean; kind: "focus" | "break" }) {
  const r = 46, c = 2 * Math.PI * r, p = Math.min(1, Math.max(0, progress));
  const a = (p * 360 - 90) * (Math.PI / 180);
  const color = kind === "break" ? "var(--color-ok)" : "var(--color-accent)";
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-paper-deep)" strokeWidth="3.5" />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)}
        transform="rotate(-90 50 50)" style={{ opacity: paused ? 0.45 : 1 }} />
      {kind === "focus" && (
        <g transform={`translate(${50 + r * Math.cos(a)} ${50 + r * Math.sin(a)}) rotate(${p * 360})`}>
          <circle r="4.2" fill="var(--color-card)" stroke={color} strokeWidth="1" />
          <path d="M2.6 0 L-0.9 -0.5 L-1.8 -2.2 L-2.4 -2.2 L-1.8 -0.45 L-2.6 -0.35 L-3.1 -1.1 L-3.5 -1.1 L-3.15 0 L-3.5 1.1 L-3.1 1.1 L-2.6 0.35 L-1.8 0.45 L-2.4 2.2 L-1.8 2.2 L-0.9 0.5 Z" fill="var(--color-ink)" />
        </g>
      )}
    </svg>
  );
}

export function ActiveFlight({ active, now, onJustFinished }: { active: ActiveSession; now: number; onJustFinished: () => void }) {
  const { state, journey, dispatch, timeZone } = useApp();
  const { t, name, fmt, date } = useI18n();
  const [confirm, setConfirm] = useState<null | "finish" | "cancel">(null);
  const closeConfirm = useCallback(() => setConfirm(null), []);
  const [wakeUntil, setWakeUntil] = useState(0);
  const [manualCalm, setManualCalm] = useState(false);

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
      if (state.settings.cabinSound) cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
    } else {
      setManualCalm(false);
      dispatch({ type: "pause", now: Date.now() });
    }
  }, [active.pausedAt, state.settings.cabinSound, state.settings.cabinVolume, state.settings.cabinMode, dispatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || confirm) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && el !== document.body && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName)) return;
      e.preventDefault();
      togglePause();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePause, confirm]);

  const wakeSupported = useWakeLock(!paused && state.settings.wakeLock);
  const touch = useIsTouchDevice();

  const remaining = remainingMs(active, now);
  const elapsedMin = elapsedMs(active, now) / 60000;
  const pass = active.kind === "focus" && state.plan
    ? livePass(state.plan, state.ledger, timeZone, { startedAt: active.startedAt, elapsedMinutes: elapsedMin, kmPerMinute: active.kmPerMinute })
    : null;
  const label = active.kind === "break"
    ? t("focus.onBreak")
    : t("focus.focusing", { activity: active.activity === "custom" && active.customActivity ? active.customActivity : t(`timer.activity.${active.activity}` as MessageKey) });

  const windowOn = state.settings.windowView;
  const leg = journey?.currentLeg;
  const legFlownKm = leg ? Math.min(leg.legKm, leg.travelledKm + elapsedMin * active.kmPerMinute) : 0;
  const flightProgress = active.kind === "focus" && leg ? Math.min(1, legFlownKm / leg.legKm) : 0;
  const legPct = leg ? Math.min(100, Math.floor(flightProgress * 100)) : 0;
  const windowDest: PostcardJob | null = active.kind === "focus" && leg
    ? { kind: "postcard", cityId: leg.toId, fromId: leg.fromId, arrivedAt: Date.UTC(2026, 0, 1), focusMinutesAtArrival: 0, timeZone }
    : null;
  const landsClock = date(expectedEndAt(active, now), undefined, { hour: "2-digit", minute: "2-digit" });
  const soundOn = state.settings.cabinSound;
  const phase: "hold" | "climb" | "cruise" | "approach" = paused ? "hold" : flightProgress < 0.12 ? "climb" : flightProgress >= 0.8 ? "approach" : "cruise";
  const seatbeltOn = phase === "climb" || phase === "approach" || phase === "hold";

  const toggleSound = () => {
    const next = !soundOn;
    buzz(10);
    dispatch({ type: "settings", patch: { cabinSound: next } });
    if (next && !paused) cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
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
      className={`${calm ? "is-calm" : ""} mx-auto flex max-w-2xl flex-col items-center gap-6 pt-4 text-center sm:pt-8 wideland:max-w-5xl xl:max-w-6xl wideland:flex-row wideland:items-start wideland:justify-center wideland:gap-x-10 short:gap-x-5 short:pt-2`}
    >
      {active.kind === "focus" && pass && state.plan && (
        <TakeoffOverlay sessionId={active.id} startedAt={active.startedAt} city={name(getCity(state.plan.stops.at(-1) ?? pass.toId).name)} time={t("timer.duration", { count: ceilMinutes(active.plannedMs) })} />
      )}
      <div className="flex flex-col items-center gap-3 wideland:sticky wideland:top-6">
        <p className="calm-fade text-sm font-semibold text-ink-soft">{paused ? t("focus.paused") : label}</p>
        {pass && !paused && (
          <p className="calm-fade -mt-1 text-xs text-ink-soft">
            {t("focus.inFlightHint", { city: name(getCity(pass.toId).name), rate: active.kmPerMinute })}
            <span className="mt-0.5 block tabular" data-dest-time="">
              {t("focus.localAt", { city: name(getCity(pass.toId).name), time: localClock(now, getCity(pass.toId).tz) })} · {t("companion.lands", { time: landsClock })}
            </span>
          </p>
        )}
        {active.kind === "focus" && (
          <div className="calm-fade flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold tracking-wider">
            <span className="rounded-full border border-line bg-card px-2.5 py-0.5 text-ink">
              {t(`focus.phase.${phase}`)}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 ${seatbeltOn ? "bg-accent/15 text-accent" : "bg-ok/15 text-ok"}`}>
              {seatbeltOn ? t("focus.seatbeltOn") : "38,000 FT"}
            </span>
            {leg && (
              <span className="rounded-full border border-line bg-card px-2.5 py-0.5 text-ink-soft tabular">
                {fmt(Math.round(legFlownKm))} / {fmt(Math.round(leg.legKm))} km · {legPct}%
              </span>
            )}
          </div>
        )}
        {active.note && <p className="max-w-xs rounded-full bg-paper-deep/70 px-4 py-1.5 text-sm font-semibold">{t("note.onboard", { note: active.note })}</p>}
        {windowOn ? (
          <>
            <div className="calm-dim relative aspect-square w-[min(72vw,19rem)] wideland:w-[min(34vw,22rem)] lg:w-[min(34vw,24rem)] xl:w-[26rem] short:w-[min(30vw,calc(100dvh-10rem))] tiny:w-[min(28vw,calc(100dvh-7.5rem))]">
              <WindowView progress={flightProgress} paused={paused} now={now} destination={windowDest} skyZone={leg ? getCity(leg.toId).tz : undefined} calm={calm} />
              <TimerRing progress={elapsedMs(active, now) / active.plannedMs} paused={paused} kind={active.kind} />
            </div>
            <p className={`tabular -mt-1 font-bold tracking-tight ${remaining >= 3_600_000 ? "text-5xl xl:text-6xl" : "text-6xl xl:text-7xl"} short:text-5xl ${paused ? "opacity-60" : ""}`} role="timer" aria-live="off" aria-label={t("timer.remaining", { time: formatClock(remaining) })}>
              <PixelText text={formatClock(remaining)} height="0.86em" /><span className="sr-only">{formatClock(remaining)}</span>
            </p>
          </>
        ) : (
          <div className="relative grid aspect-square w-[min(78vw,20rem)] place-items-center wideland:w-[min(38vw,24rem)] xl:w-[26rem] short:w-[min(34vw,calc(100dvh-5rem))]">
            <TimerRing progress={elapsedMs(active, now) / active.plannedMs} paused={paused} kind={active.kind} />
            <p className={`tabular relative font-bold tracking-tight ${remaining >= 3_600_000 ? "text-5xl sm:text-6xl" : "text-6xl sm:text-7xl"} ${paused ? "opacity-60" : ""}`} role="timer" aria-live="off" aria-label={t("timer.remaining", { time: formatClock(remaining) })}>
              <PixelText text={formatClock(remaining)} height="0.86em" /><span className="sr-only">{formatClock(remaining)}</span>
            </p>
          </div>
        )}
        <p className="calm-hint -mt-2 text-xs text-ink-soft" aria-hidden="true">{t("focus.calmHint")}</p>
      </div>

      <div className="calm-fade flex w-full max-w-xl flex-col items-center gap-5 wideland:min-w-0 wideland:flex-1 short:gap-3">
        {pass && <ArtImage eager className="w-full max-w-xl" job={{ kind: "pass", input: pass }} alt={`${name(getCity(pass.fromId).name)} → ${name(getCity(pass.toId).name)}`} />}

        <div className="grid w-full max-w-md grid-cols-2 gap-2">
          <button onClick={togglePause} className="min-h-14 whitespace-nowrap rounded-2xl bg-ink px-2 font-semibold text-paper short:min-h-12 short:text-sm">
            {paused ? t("timer.resume") : t("timer.pause")}
          </button>
          <button onClick={() => { if (active.kind === "break") dispatch({ type: "finish", now: Date.now() }); else setConfirm("finish"); }}
            className="min-h-14 whitespace-nowrap rounded-2xl border border-ink px-2 font-semibold short:min-h-12 short:text-sm">
            {t("timer.complete")}
          </button>
        </div>

        {/* Quick Flight Comfort Bar: gapless cabin audio + instant night-cabin mode */}
        <div className="flex w-full max-w-md flex-col gap-2 rounded-2xl border border-line bg-card/80 p-3 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={soundOn} aria-label={t("focus.cabinToggleAria")} onClick={toggleSound}
              className={`tap flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold ${soundOn ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"}`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {soundOn ? <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></>
                  : <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></>}
              </svg>
              <span>{soundOn ? t("focus.cabinOn") : t("focus.cabinOff")}</span>
            </button>
            {active.kind === "focus" && !paused && (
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

        <button onClick={() => setConfirm("cancel")} className="-mt-1 min-h-11 px-3 text-sm font-semibold text-ink-soft underline underline-offset-4 short:-mt-1">
          {t("timer.cancel")}
        </button>
        <p className="hidden text-xs text-ink-soft sm:block" aria-hidden="true">{t("focus.shortcuts")}</p>

        <ConfirmSheet open={confirm === "finish"} title={t("focus.finishTitle")}
          body={elapsedMs(active, now) < 60_000 ? t("focus.tooShort") : t("focus.finishConfirm", { minutes: Math.floor(elapsedMs(active, now) / 60000) })}
          confirmLabel={t("timer.complete")} cancelLabel={t("focus.keepGoing")} onCancel={closeConfirm}
          onConfirm={() => { setConfirm(null); dispatch({ type: "finish", now: Date.now() }); onJustFinished(); }} />
        <ConfirmSheet open={confirm === "cancel"} title={t("focus.cancelTitle")} body={t("focus.cancelConfirm")} destructive
          confirmLabel={t("focus.cancelSession")} cancelLabel={t("focus.keepGoing")} onCancel={closeConfirm}
          onConfirm={() => { setConfirm(null); dispatch({ type: "cancel", now: Date.now() }); }} />

        {touch && wakeSupported && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-[var(--color-ink)]" checked={state.settings.wakeLock} onChange={(e) => dispatch({ type: "settings", patch: { wakeLock: e.target.checked } })} />
            {t("focus.keepAwake")}
          </label>
        )}
        <div className="w-full max-w-md text-left"><LockScreenOptions collapsible includeCabin={false} /></div>
        <p className="max-w-md text-xs text-ink-soft">{t("focus.awayNote")}</p>
      </div>
    </section>
  );
}

