"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/react";
import { dismissToast, getToast, onToast, toast } from "./toast";

/** Whether the device has a connection; the app itself keeps working without one. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (f) => { window.addEventListener("online", f); window.addEventListener("offline", f); return () => { window.removeEventListener("online", f); window.removeEventListener("offline", f); }; },
    () => navigator.onLine, () => true);
}

/** Connection state and toasts, together at the top below the notch, so they never cover the buttons people press. */
export function StatusStack() {
  const { t } = useI18n();
  const online = useOnline();
  const wasOffline = useRef(false);
  const item = useSyncExternalStore(onToast, getToast, () => null);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!online) wasOffline.current = true;
    else if (wasOffline.current) { wasOffline.current = false; toast(t("ui.backOnline")); }
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!item || held) return;
    const id = window.setTimeout(() => dismissToast(item.id), item.action ? 7000 : 3800);
    return () => window.clearTimeout(id);
  }, [item, held]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex flex-col items-center gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(.75rem,env(safe-area-inset-top))]">
      <div role="status">
        {!online && (
          <p className="toast-in flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper shadow-lg" data-offline="">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 1.5-7.7A6 6 0 0 0 7.6 8.6 4.7 4.7 0 0 0 7 18zM4 3l17 18" /></svg>
            {t("pwa.offline")}
          </p>
        )}
      </div>
      <div role="status" aria-live={item?.tone === "error" ? "assertive" : "polite"} className="flex w-full justify-center">
        {item && (
          <div key={item.id} data-toast={item.tone} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
            className="toast-in pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl bg-ink py-1.5 pl-4 pr-1.5 text-sm text-paper shadow-xl">
            <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-black ${item.tone === "error" ? "bg-[#f2b8a8] text-[#5a1a12]" : "bg-[#bfe3c8] text-[#1f4a2c]"}`}>{item.tone === "error" ? "!" : "✓"}</span>
            <span className="min-w-0 flex-1 py-1.5 font-semibold">{item.text}</span>
            {item.action && <button type="button" onClick={() => { item.action!.run(); dismissToast(item.id); }} className="min-h-11 shrink-0 rounded-xl px-3 font-bold underline underline-offset-4">{item.action.label}</button>}
            <button type="button" aria-label={t("common.close")} onClick={() => dismissToast(item.id)} className="grid h-11 w-9 shrink-0 place-items-center opacity-70">×</button>
          </div>
        )}
      </div>
    </div>
  );
}
