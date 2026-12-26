"use client";
import type { ActivityId, SessionKind } from "@/features/focus/timer";
import { nativeHaptic } from "@/lib/nativeBridge";
import type { Action, Settings } from "@/store/state";
import { cabin } from "./cabin";

export const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * Start a session from a tap. Must be called synchronously inside the click handler:
 * iOS only lets audio start inside a user gesture.
 */
export function startSession(
  dispatch: (a: Action) => void,
  settings: Settings,
  opts: { minutes: number; activity: ActivityId; customActivity?: string; kind?: SessionKind; remember?: boolean; rememberActivity?: boolean; note?: string },
) {
  if (settings.cabinSound) {
    cabin.start(settings.cabinVolume, settings.cabinMode);
    if ((opts.kind ?? "focus") === "focus") cabin.boardingChime();
  }
  const patch: Partial<Settings> = {};
  if (opts.remember) patch.defaultMinutes = Math.max(5, Math.min(180, Math.round(opts.minutes)));
  if (opts.remember || opts.rememberActivity) {
    patch.activity = opts.activity;
    if (opts.activity === "custom") patch.customActivity = (opts.customActivity ?? "").trim().slice(0, 30);
  }
  if (Object.keys(patch).length > 0) dispatch({ type: "settings", patch });
  dispatch({
    type: "start",
    id: newId(),
    minutes: opts.minutes,
    activity: opts.activity,
    customActivity: opts.customActivity,
    kind: opts.kind,
    note: opts.note,
    now: Date.now(),
  });
}

/** Light haptic tap where supported (native iOS/Android Taptic Engine or browser Vibration API). */
export function buzz(pattern: number | number[] = 20) {
  const heavy = Array.isArray(pattern) ? pattern.length > 1 : pattern >= 20;
  void nativeHaptic(heavy).then((handled) => {
    if (handled) return;
    try {
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return; // before the first tap the browser would refuse (and log a warning)
      navigator.vibrate?.(pattern);
    } catch { /* unsupported */ }
  });
}
