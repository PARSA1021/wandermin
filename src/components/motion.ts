"use client";
/** Decorative motion is off when the app setting or the device asks for less of it. */
export function motionOff(): boolean {
  if (typeof window === "undefined") return true;
  return document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
