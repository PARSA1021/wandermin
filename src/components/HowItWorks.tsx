"use client";
import { useEffect, useState } from "react";
import { PILOT_RANKS, getPilotRank } from "@/features/travel/rewards";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import type { MessageKey } from "@/i18n";
import { BottomSheet } from "./BottomSheet";
import { IntroContent } from "./Onboarding";

type SheetTab = "guide" | "manual";

function ManualBlock({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-line bg-paper p-3.5">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{body}</p>
    </div>
  );
}

/** "How it works" + transparent "Flight Manual" (navigation math, speed logic, honest focus rules, rank table). */
export function HowItWorksSheet({ open, onClose, initialTab = "guide" }: { open: boolean; onClose: () => void; initialTab?: SheetTab }) {
  const { t, fmt } = useI18n();
  const { journey } = useApp();
  const [tab, setTab] = useState<SheetTab>(initialTab);
  useEffect(() => { if (open) setTab(initialTab); }, [open, initialTab]);

  const currentRank = getPilotRank(journey?.totalKm ?? 0).current.id;

  return (
    <BottomSheet open={open} onClose={onClose} labelledBy="intro-title" wide>
      <div className="px-5 pb-6 pt-2 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="intro-title" className="text-xl font-bold">{t("welcome.howItWorks")}</h2>
          <div role="tablist" aria-label={t("welcome.howItWorks")} className="flex rounded-full border border-line bg-paper p-0.5 text-xs font-semibold">
            {(["guide", "manual"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`min-h-9 rounded-full px-3 transition-colors ${tab === k ? "bg-ink text-paper" : "text-ink-soft"}`}>
                {t(`manual.tab.${k}`)}
              </button>
            ))}
          </div>
        </div>

        {tab === "guide" ? (
          <>
            <p className="mb-4 mt-1 text-sm text-ink-soft">{t("welcome.lead")}</p>
            <IntroContent />
          </>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <ManualBlock title={t("manual.speedTitle")} body={t("manual.speedBody")} />
            <ManualBlock title={t("manual.navTitle")} body={t("manual.navBody")} />
            <ManualBlock title={t("manual.honestTitle")} body={t("manual.honestBody")} />
            <div className="rounded-2xl border border-line bg-paper p-3.5">
              <h3 className="text-sm font-bold text-ink">{t("manual.ranksTitle")}</h3>
              <p className="mt-1 text-xs text-ink-soft">{t("manual.ranksBody")}</p>
              <ul className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {PILOT_RANKS.map((r) => {
                  const active = r.id === currentRank;
                  return (
                    <li key={r.id} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs ${active ? "border-accent bg-accent/10 font-bold text-ink" : "border-line bg-card text-ink-soft"}`}>
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-black ${active ? "bg-accent text-paper" : "bg-paper-deep text-ink"}`}>{r.code}</span>
                      <span className="min-w-0 flex-1 truncate">
                        <span className="block truncate text-ink">{t(`rewards.rank.${r.id}` as MessageKey)}</span>
                        <span className="tabular">{fmt(r.minKm)} km+</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
        <button onClick={onClose} className="tap mt-6 min-h-12 w-full rounded-xl bg-ink font-semibold text-paper">{t("common.close")}</button>
      </div>
    </BottomSheet>
  );
}

/** Small "?" pill that opens the explanation from anywhere. */
export function HowItWorksButton({ className = "", initialTab = "guide", labelKey = "help.open" }: { className?: string; initialTab?: SheetTab; labelKey?: MessageKey }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`tap inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-sm font-semibold text-ink-soft ${className}`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5v.7M12 17h.01" /></svg>
        {t(labelKey)}
      </button>
      <HowItWorksSheet open={open} onClose={() => setOpen(false)} initialTab={initialTab} />
    </>
  );
}
