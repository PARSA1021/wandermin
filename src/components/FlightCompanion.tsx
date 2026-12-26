"use client";
/**
 * Keeps the flight visible outside the app while a session runs:
 *  - Media Session (with the opt-in cabin sound): lock-screen "now playing" card with the flight,
 *    landing time and a progress bar; its play/pause buttons pause and resume the session.
 *  - Notification (opt-in): a quiet lock-screen notice with the landing time.
 *  - While audio plays, its timeupdate events let us record completion even with the screen off.
 * Nothing here counts time: every value comes from the stored timestamps.
 */
import { useEffect, useRef } from "react";
import { drawLockArt } from "./lockArt";
import { getCity } from "@/data";
import { elapsedMs, expectedEndAt, formatClock, isDue, remainingMs } from "@/features/focus/timer";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { cancelNativeFlightAlarm, isCapacitorNative, scheduleNativeFlightAlarm } from "@/lib/nativeBridge";
import { cabin } from "./cabin";
import { buzz } from "./session";

const TAG = "wm-flight";
const TAB_ID = Math.random().toString(36).slice(2);

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try { return (await navigator.serviceWorker.getRegistration()) ?? null; } catch { return null; }
}

async function notify(title: string, body: string, opts: { silent: boolean; tag?: string }) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const reg = await registration();
  const options: NotificationOptions = { body, tag: opts.tag ?? TAG, silent: opts.silent, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" };
  try {
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch { /* some platforms only allow notifications from installed apps */ }
}

async function clearNotice() {
  const reg = await registration();
  try { (await reg?.getNotifications({ tag: TAG }))?.forEach((n) => n.close()); } catch { /* ignore */ }
}

export function FlightCompanion() {
  const { state, journey, dispatch, timeZone } = useApp();
  const journeyRef = useRef(journey);
  journeyRef.current = journey;
  const artRef = useRef<{ refresh: () => void; last: number } | null>(null);
  const { t, name, date } = useI18n();
  const stateRef = useRef(state);
  stateRef.current = state;
  const active = state.active;
  const paused = active?.pausedAt != null;
  const destination = journey?.currentLeg ? getCity(journey.currentLeg.toId) : null;
  const clock = (ms: number) => date(ms, undefined, { hour: "2-digit", minute: "2-digit" });

  const title = !active ? "" : active.kind === "break" ? t("companion.breakTitle")
    : t("companion.title", { city: destination ? name(destination.name) : "—" });
  const body = (now: number) => !active ? "" : paused ? t("companion.pausedBody", { time: formatClock(remainingMs(active, now)) })
    : active.kind === "break" ? t("companion.endsAt", { time: clock(expectedEndAt(active, now)) })
    : t("companion.lands", { time: clock(expectedEndAt(active, now)) });

  // Ensure completion fires on schedule even while viewing Home, Map, Journal, or Profile
  useEffect(() => {
    if (!active || paused) return;
    const ms = remainingMs(active, Date.now());
    const id = window.setTimeout(() => dispatch({ type: "reconcile", now: Date.now() }), Math.max(0, ms + 80));
    return () => window.clearTimeout(id);
  }, [active?.id, active?.pausedAt, active?.pausedTotalMs, active?.plannedMs, active?.startedAt, paused, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prevent overlapping cabin audio across multiple open browser tabs
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("wandermin-audio");
    ch.onmessage = (e: MessageEvent<{ type?: string; tab?: string }>) => {
      if (e.data?.type === "claim" && e.data.tab !== TAB_ID) cabin.stop();
    };
    return () => ch.close();
  }, []);

  // cabin sound follows focus sessions (kept quiet during breaks so rest feels restful)
  useEffect(() => {
    cabin.setVolume(state.settings.cabinVolume);
    cabin.setMode(state.settings.cabinMode);
    if (active && active.kind === "focus" && state.settings.cabinSound && !paused) {
      if (!document.hidden && !cabin.playing()) {
        cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
        if (typeof BroadcastChannel !== "undefined") {
          const ch = new BroadcastChannel("wandermin-audio");
          ch.postMessage({ type: "claim", tab: TAB_ID });
          ch.close();
        }
      }
    }
    else if (active && paused) cabin.pause();
    else cabin.stop();
  }, [active?.id, active?.kind, paused, state.settings.cabinSound, state.settings.cabinVolume, state.settings.cabinMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // lock-screen media card
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    if (!active || !state.settings.cabinSound) {
      ms.metadata = null;
      ms.playbackState = "none";
      return;
    }
    const now = Date.now();
    ms.metadata = new MediaMetadata({
      title, artist: body(now), album: "AIRMIND",
      artwork: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }],
    });
    ms.playbackState = paused ? "paused" : "playing";
    const setPosition = () => {
      const a = stateRef.current.active;
      if (!a) return;
      try { ms.setPositionState({ duration: a.plannedMs / 1000, position: Math.min(a.plannedMs, elapsedMs(a, Date.now())) / 1000, playbackRate: 1 }); } catch { /* unsupported */ }
    };
    setPosition();
    // swap the icon for a large live flight card (scene, route, progress, landing time)
    const icons = [{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }];
    let alive = true;
    const refresh = async () => {
      const a = stateRef.current.active, j = journeyRef.current;
      if (!a || a.kind !== "focus" || !j?.currentLeg) return;
      const now = Date.now(), leg = j.currentLeg;
      const flown = Math.min(leg.legKm, leg.travelledKm + (elapsedMs(a, now) / 60000) * a.kmPerMinute);
      const isPaused = a.pausedAt !== null;
      const art = await drawLockArt({
        fromId: leg.fromId, toId: leg.toId, progress: flown / leg.legKm, timeZone, paused: isPaused, landsAt: expectedEndAt(a, now),
        bigLine: isPaused ? t("focus.paused") : t("companion.lands", { time: clock(expectedEndAt(a, now)) }),
        smallLine: `${name(getCity(leg.fromId).name)} → ${name(getCity(leg.toId).name)}`,
      });
      if (!alive || !art || !stateRef.current.active) return;
      ms.metadata = new MediaMetadata({ title, artist: body(Date.now()), album: "AIRMIND", artwork: [{ src: art, sizes: "1024x1024", type: "image/png" }, ...icons] });
      if (artRef.current) artRef.current.last = Date.now();
    };
    // the 1024px card is drawn when the main thread is idle (never in the middle of the takeoff animation)
    const whenIdle = (fn: () => void) => { const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }; if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 3000 }); else window.setTimeout(fn, 300); };
    const later = () => whenIdle(() => void refresh());
    artRef.current = { refresh: later, last: Date.now() };
    const first = window.setTimeout(later, 2600);
    const every = window.setInterval(later, 60_000);
    const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => { try { ms.setActionHandler(action, handler); } catch { /* unsupported action */ } };
    set("play", () => { dispatch({ type: "resume", now: Date.now() }); cabin.start(stateRef.current.settings.cabinVolume, stateRef.current.settings.cabinMode); });
    set("pause", () => { dispatch({ type: "pause", now: Date.now() }); cabin.pause(); });
    for (const a of ["seekto", "seekbackward", "seekforward", "previoustrack", "nexttrack"] as MediaSessionAction[]) set(a, null);
    const el = cabin.element();
    el?.addEventListener("play", setPosition);
    return () => { alive = false; window.clearTimeout(first); window.clearInterval(every); artRef.current = null; el?.removeEventListener("play", setPosition); };
  }, [active?.id, paused, state.settings.cabinSound, title, state.settings.locale]); // eslint-disable-line react-hooks/exhaustive-deps

  // with the screen off, the playing audio keeps firing timeupdate: use it to land on time
  useEffect(() => {
    const el = cabin.element();
    if (!el) return;
    let last = 0;
    const tick = () => {
      const now = Date.now();
      if (now - last < 1000) return;
      last = now;
      const a = stateRef.current.active;
      if (a && a.pausedAt === null && isDue(a, now)) dispatch({ type: "reconcile", now });
      else if (artRef.current && now - artRef.current.last > 60_000) { artRef.current.last = now; artRef.current.refresh(); }
    };
    el.addEventListener("timeupdate", tick);
    return () => el.removeEventListener("timeupdate", tick);
  }, [dispatch]);

  // quiet lock-screen notice while flying (web) + exact OS alarm scheduling (native Capacitor)
  useEffect(() => {
    if (!state.settings.lockNotice) {
      clearNotice();
      void cancelNativeFlightAlarm();
      return;
    }
    if (active) {
      const now = Date.now();
      if (isCapacitorNative()) {
        if (!paused) {
          const endMs = expectedEndAt(active, now);
          const alarmTitle = active.kind === "break"
            ? t("focus.breakDone")
            : destination
              ? t("companion.arrivedTitle", { city: name(destination.name) })
              : t("companion.doneTitle");
          const alarmBody = active.kind === "break"
            ? t("home.nextFlight")
            : destination
              ? t("companion.arrivedBody")
              : t("companion.doneBody", { minutes: Math.round(active.plannedMs / 60000) });
          void scheduleNativeFlightAlarm({ atMs: endMs, title: alarmTitle, body: alarmBody });
        } else {
          void cancelNativeFlightAlarm();
        }
      } else {
        notify(title, body(now), { silent: true });
      }
    } else {
      clearNotice();
      void cancelNativeFlightAlarm();
    }
  }, [active?.id, active?.kind, active?.plannedMs, paused, state.settings.lockNotice, title]); // eslint-disable-line react-hooks/exhaustive-deps

  // chime and a final notice when a focus session lands
  const seen = useRef({ ledger: state.ledger.length, arrivals: state.pendingArrivals.length });
  useEffect(() => {
    const before = seen.current;
    seen.current = { ledger: state.ledger.length, arrivals: state.pendingArrivals.length };
    if (state.ledger.length <= before.ledger) return;
    cabin.stop();
    const last = state.ledger.at(-1)!;
    // Deduplicate chimes/notifications when multiple browser tabs sync the same session via storage
    let shouldNotify = !document.hidden;
    try {
      const handled = localStorage.getItem("wm-chime-id");
      if (handled === last.id) return;
      localStorage.setItem("wm-chime-id", last.id);
      shouldNotify = true;
    } catch { /* private mode */ }
    if (shouldNotify) {
      // a postcard gets its postmark; a session that ends in mid-air gets the quiet chime
      if (state.pendingArrivals.length > before.arrivals) { cabin.stamp(); buzz([20, 240, 70]); }
      else { cabin.ding(); buzz([40, 80, 40]); }
    }
    if (!state.settings.lockNotice || !shouldNotify || isCapacitorNative()) return;
    const arrived = state.pendingArrivals.length > before.arrivals ? state.pendingArrivals.at(-1) : undefined;
    if (arrived) notify(t("companion.arrivedTitle", { city: name(getCity(arrived).name) }), t("companion.arrivedBody"), { silent: false, tag: "wm-arrival" });
    else notify(t("companion.doneTitle"), t("companion.doneBody", { minutes: Math.round(last.focusedMs / 60000) }), { silent: false, tag: "wm-arrival" });
  }, [state.ledger.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // a break that ran out: chime, buzz and (if enabled) a notice inviting the next flight
  const breakOver = state.notice?.kind === "break-over";
  useEffect(() => {
    if (!breakOver) return;
    cabin.stop();
    if (document.hidden) return;
    cabin.ding();
    buzz([30, 60, 30]);
    if (state.settings.lockNotice && !isCapacitorNative()) notify(t("focus.breakDone"), t("home.nextFlight"), { silent: false, tag: "wm-arrival" });
  }, [breakOver]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
