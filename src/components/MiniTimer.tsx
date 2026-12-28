"use client";
/**
 * The flight in a small always-on-top window (Document Picture-in-Picture: Chrome and Edge on a computer),
 * so the time stays in sight while working in another program. The window lives outside the pages:
 * it survives moving around the app, and its own clock keeps ticking while the app's tab is in the background.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { getCity } from "@/data";
import { elapsedMs, formatClock, isDue, remainingMs, type ActiveSession } from "@/features/focus/timer";
import type { PostcardJob } from "@/features/art/jobs";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { PlayPauseIcon } from "./MorphIcon";
import { PixelText } from "./PixelText";
import { TimerRing } from "./TimerRing";
import { WindowView } from "./WindowView";

interface PipApi { requestWindow(o: { width: number; height: number }): Promise<Window> }
const api = () => (typeof window === "undefined" ? undefined : (window as Window & { documentPictureInPicture?: PipApi }).documentPictureInPicture);

let current: Window | null = null;
const subs = new Set<() => void>();
const set = (w: Window | null) => { current = w; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const useMiniWindow = () => useSyncExternalStore(subscribe, () => current, () => null);
/** False on the server and until mounted, so the first render always matches. */
export const useMiniSupported = () => useSyncExternalStore(subscribe, () => !!api(), () => false);

const LOOK = ["data-theme", "data-crew", "data-motion", "lang"];
const dress = (w: Window) => LOOK.forEach((a) => {
  const v = document.documentElement.getAttribute(a);
  if (v === null) w.document.documentElement.removeAttribute(a); else w.document.documentElement.setAttribute(a, v);
});

/** Open or close it. Opening only works straight from a click or key press. */
export async function toggleMini() {
  if (current) { current.close(); return; }
  try {
    const w = await api()?.requestWindow({ width: 260, height: 320 });
    if (!w) return;
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => w.document.head.append(n.cloneNode(true)));
    w.document.title = "AIRMIND";
    dress(w);
    w.addEventListener("pagehide", () => { if (current === w) set(null); });
    set(w);
  } catch { /* refused by the browser: the tab title still shows the time */ }
}

/** A clock run by the small window itself; the tab's own timers slow down once it is hidden. */
function useWindowClock(win: Window, active: ActiveSession | null) {
  const [now, setNow] = useState(() => Date.now());
  const running = !!active && active.pausedAt === null;
  const phase = active ? (active.startedAt + active.pausedTotalMs) % 1000 : 0;
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const tick = () => { const n = Date.now(); setNow(n); id = win.setTimeout(tick, 1004 - ((((n - phase) % 1000) + 1000) % 1000)); };
    tick();
    return () => win.clearTimeout(id);
  }, [win, running, phase]);
  return now;
}

function MiniBody({ win }: { win: Window }) {
  const { state, journey, dispatch } = useApp();
  const { t, name } = useI18n();
  const active = state.active;
  const now = useWindowClock(win, active);

  // land on time even when the tab behind is asleep
  useEffect(() => { if (active && active.pausedAt === null && isDue(active, now)) dispatch({ type: "reconcile", now: Date.now() }); }, [active, now, dispatch]);

  // once over: say so when there is something to come back for, otherwise get out of the way
  const last = useRef({ kind: active?.kind, records: state.ledger.length });
  useEffect(() => { if (active) last.current = { kind: active.kind, records: state.ledger.length }; }, [active, state.ledger.length]);
  const arrived = state.pendingArrivals.length > 0, landed = arrived || last.current.kind === "break" || state.ledger.length > last.current.records;
  const sawArrival = useRef(false);
  useEffect(() => {
    if (active) { sawArrival.current = false; return; }
    if (!landed || (sawArrival.current && !arrived)) win.close(); // cancelled, or the card was opened in the app
    if (arrived) sawArrival.current = true;
  }, [active, landed, arrived, win]);

  const back = () => { window.focus(); win.close(); };
  if (!active) {
    const at = state.pendingArrivals.at(-1);
    return (
      <div data-mini="done" className="flex h-dvh flex-col items-center justify-center gap-4 p-4 text-center">
        <p role="status" className="break-keep text-lg font-black leading-snug">{at ? t("mini.arrived", { city: name(getCity(at).name) }) : t(last.current.kind === "break" ? "focus.breakDone" : "focus.done")}</p>
        <button type="button" data-mini-back="" onClick={back} className="tap cta min-h-12 rounded-xl bg-accent px-5 font-semibold text-paper">{t(at ? "mini.openCard" : "mini.back")}</button>
      </div>
    );
  }

  const paused = active.pausedAt !== null, focus = active.kind === "focus", leg = focus ? journey?.currentLeg : undefined;
  const flown = leg ? Math.min(1, (leg.travelledKm + (elapsedMs(active, now) / 60000) * active.kmPerMinute) / leg.legKm) : 0;
  const dest: PostcardJob | null = leg ? { kind: "postcard", cityId: leg.toId, fromId: leg.fromId, arrivedAt: Date.UTC(2026, 0, 1), focusMinutesAtArrival: 0, timeZone: "UTC" } : null;
  return (
    <div data-mini="flight" className="flex h-dvh flex-col items-center justify-center gap-[2.5vh] overflow-hidden p-2 text-center">
      <div className="relative aspect-square w-[min(80vw,54vh)] shrink-0">
        <WindowView progress={flown} paused={paused} now={now} destination={dest} skyZone={leg ? getCity(leg.toId).tz : undefined} calm />
        <TimerRing progress={elapsedMs(active, now) / active.plannedMs} paused={paused} kind={active.kind} />
      </div>
      <p role="timer" aria-live="off" className={`text-[min(17vw,15vh)] font-bold leading-none ${paused ? "opacity-60" : ""}`}><PixelText text={formatClock(remainingMs(active, now))} height="0.8em" /><span className="sr-only">{formatClock(remainingMs(active, now))}</span></p>
      <div className="flex w-full max-w-72 items-center justify-center gap-2">
        <button type="button" data-mini-pause="" aria-label={t(paused ? "timer.resume" : "timer.pause")} onClick={() => dispatch({ type: paused ? "resume" : "pause", now: Date.now() })}
          className="tap grid h-10 w-12 shrink-0 place-items-center rounded-xl bg-ink text-paper"><PlayPauseIcon paused={paused} /></button>
        <button type="button" onClick={back} className="tap min-h-10 min-w-0 truncate rounded-xl border border-line bg-card px-3 text-sm font-semibold">{leg ? `→ ${name(getCity(leg.toId).name)}` : t("mini.back")}</button>
      </div>
    </div>
  );
}

export function MiniTimer() {
  const win = useMiniWindow();
  useEffect(() => {
    if (!win) return;
    const o = new MutationObserver(() => dress(win));
    o.observe(document.documentElement, { attributes: true, attributeFilter: LOOK });
    return () => o.disconnect();
  }, [win]);
  return win ? createPortal(<MiniBody win={win} />, win.document.body) : null;
}
