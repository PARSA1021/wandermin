"use client";
import type { DayCell } from "@/features/travel/rewards";
import { useI18n } from "@/i18n/react";

/** One day as a post-office cancellation: inked when a postcard flight was flown, darker for more focus. */
function Postmark({ cell, today }: { cell: DayCell; today: boolean }) {
  const { date } = useI18n();
  const [y, m, d] = cell.dayKey.split("-").map(Number) as [number, number, number];
  const tilt = ((y * 372 + m * 31 + d) * 7) % 23 - 11;
  const inked = cell.level > 0;
  return (
    <span className="relative block aspect-square w-full" data-postmark={cell.level}>
      <svg viewBox="0 0 40 40" className={`h-full w-full ${inked ? "text-accent" : "text-ink-soft"}`} style={inked ? { transform: `rotate(${tilt}deg)`, opacity: 0.55 + cell.level * 0.11 } : { opacity: today ? 0.9 : 0.35 }} fill="none" stroke="currentColor" aria-hidden="true">
        {inked ? <><circle cx="20" cy="20" r="17.5" strokeWidth="2.4" /><circle cx="20" cy="20" r="13.5" strokeWidth="1" /><path d="M8.5 13.5h23M8.5 27.5h23" strokeWidth="1.1" /></>
          : <circle cx="20" cy="20" r="16.5" strokeWidth={today ? 1.8 : 1.2} strokeDasharray="3 3.5" />}
      </svg>
      <span className={`absolute inset-0 grid place-items-center text-[11px] font-bold tabular ${inked ? "text-ink" : "text-ink-soft"}`}>{d}</span>
      <span className="sr-only">{date(Date.UTC(y, m - 1, d, 12), "UTC", { dateStyle: "medium" })}: {Math.round(cell.minutes)}</span>
    </span>
  );
}

/** A row or page of daily postmarks, oldest first; the last one is today. */
export function Postmarks({ days, label, className = "" }: { days: DayCell[]; label: string; className?: string }) {
  return (
    <ul aria-label={label} className={`grid grid-cols-7 gap-1.5 ${className}`}>
      {days.map((d, i) => <li key={d.dayKey}><Postmark cell={d} today={i === days.length - 1} /></li>)}
    </ul>
  );
}
