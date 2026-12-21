"use client";
import type { ReactNode } from "react";

/** Pause bars that close into a play triangle, and back. */
export function PlayPauseIcon({ paused, size = 16 }: { paused: boolean; size?: number }) {
  return <span aria-hidden="true" className="play-morph" data-paused={paused || undefined} style={{ width: size, height: size }}><i /><i /></span>;
}

/** Two icons in one place: the old one turns away as the new one turns in. */
export function SwapIcon({ on, off, done }: { on: ReactNode; off: ReactNode; done: boolean }) {
  return <span aria-hidden="true" className="swap-icon" data-done={done || undefined}><span>{off}</span><span>{on}</span></span>;
}
export const CheckIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9.5 18 20 6.5" /></svg>;
