"use client";
import { useState } from "react";
import { RANKS, getRank } from "@/features/travel/rewards";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import type { MessageKey } from "@/i18n";
import { BottomSheet } from "./BottomSheet";
import { IntroContent } from "./Onboarding";

/** Simple, clutter-free help sheet with quick visual guide + rank milestones. */
export function HowItWorksSheet({ open, onClose }: { open: boolean; onClose: () => void; initialTab?: "guide" | "manual" }) {
  const { t } = useI18n();
  const { journey } = useApp();
  const currentRank = getRank(journey?.arrivals.length ?? 0).current.id;

  return (
    <BottomSheet open={open} onClose={onClose} labelledBy="intro-title" wide>
      <div className="px-5 pb-6 pt-2 sm:p-6">
        <h2 id="intro-title" className="text-xl font-bold">{t("welcome.howItWorks")}</h2>
        <p className="mb-4 mt-1 text-sm text-ink-soft">{t("welcome.lead")}</p>
        <IntroContent />

        <div className="mt-5 rounded-2xl border border-line bg-paper p-3.5">
          <h3 className="text-sm font-bold text-ink">{t("manual.ranksTitle")}</h3>
          <p className="mt-1 text-xs text-ink-soft">{t("manual.honestBody")}</p>
          <ul className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {RANKS.map((r) => {
              const active = r.id === currentRank;
              return (
                <li key={r.id} className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${active ? "border-accent bg-accent/10 font-bold text-ink" : "border-line bg-card text-ink-soft"}`}>
                  <span className="truncate text-ink">{t(`rewards.rank.${r.id}` as MessageKey)}</span>
                  <span className="shrink-0 text-[11px] tabular">{t("rewards.cards", { n: r.cards })}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <button onClick={onClose} className="tap mt-5 min-h-12 w-full rounded-xl bg-ink font-semibold text-paper">{t("common.close")}</button>
      </div>
    </BottomSheet>
  );
}

/** Small "?" pill that opens the explanation from anywhere. */
export function HowItWorksButton({ className = "", labelKey = "help.open" }: { className?: string; initialTab?: "guide" | "manual"; labelKey?: MessageKey }) {
  const { t } = useI18n();
  const { state } = useApp();
  const known = state.ledger.length > 0; // newcomers see the word; later the icon opens to show it
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t(labelKey)} className={`tap inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-card px-3 text-sm font-semibold text-ink-soft ${className}`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5v.7M12 17h.01" /></svg>
        {known ? <span className="label-reveal"><span>{t(labelKey)}</span></span> : <span className="ml-1.5">{t(labelKey)}</span>}
      </button>
      <HowItWorksSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
