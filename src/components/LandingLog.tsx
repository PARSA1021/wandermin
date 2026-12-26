"use client";
import { useId, useState } from "react";
import { useApp } from "@/store/AppProvider";
import { LOG_MAX } from "@/store/state";
import { useI18n } from "@/i18n/react";

/** One optional line after landing: what came out of the session. Saved as it is typed. */
export function LandingLog({ sessionId, className = "" }: { sessionId: string; className?: string }) {
  const { state, dispatch } = useApp();
  const { t } = useI18n();
  const id = useId();
  const [text, setText] = useState(() => state.ledger.find((s) => s.id === sessionId)?.log ?? "");
  return (
    <div className={className} data-landing-log="">
      <label htmlFor={id} className="block text-sm font-bold">{t("log.label")}</label>
      <input id={id} value={text} maxLength={LOG_MAX} enterKeyHint="done" autoComplete="off" placeholder={t("log.placeholder")} aria-describedby={`${id}-hint`}
        onChange={(e) => { setText(e.target.value); dispatch({ type: "log", sessionId, text: e.target.value }); }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
        className="mt-2 min-h-12 w-full rounded-xl border border-line bg-paper px-4" />
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-soft">{t("log.hint")}</p>
    </div>
  );
}
