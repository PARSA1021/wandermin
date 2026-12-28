"use client";
import { useEffect, useId, useRef } from "react";
import { MAIL_NAME_MAX } from "@/features/mail/mail";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { buzz } from "./session";

/** Names worth offering again: people written to before, then people who have written. */
export function usePals(): string[] {
  const { state } = useApp();
  return [...new Set([...state.pals, ...state.inbox.map((m) => m.name)])].filter(Boolean).slice(0, 4);
}

/** Who is this postcard for? A name only: it stays on this device until the card is sent. */
export function RecipientField({ value, onChange, focusHash = false }: { value: string; onChange: (name: string) => void; focusHash?: boolean }) {
  const { t } = useI18n();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const pals = usePals().filter((p) => p !== value.trim());
  useEffect(() => { if (focusHash && window.location.hash === "#to") input.current?.focus(); }, [focusHash]);
  return (
    <div data-recipient="">
      <label htmlFor={id} className="text-sm font-bold">{t("to.label")}</label>
      <input ref={input} id={id} value={value} maxLength={MAIL_NAME_MAX} placeholder={t("to.placeholder")} autoComplete="off" enterKeyHint="done" onChange={(e) => onChange(e.target.value)}
        className="mt-2 min-h-12 w-full rounded-xl border border-line bg-card px-4" />
      {pals.length > 0 && !value.trim() && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {pals.map((p) => <button key={p} type="button" data-pal={p} onClick={() => { buzz(6); onChange(p); }} className="tap min-h-9 max-w-40 truncate rounded-full border border-line bg-card px-3 text-sm font-semibold text-ink-soft">{p}</button>)}
        </div>
      )}
    </div>
  );
}
