"use client";
import { useEffect, useState, type ReactNode } from "react";
import { isNativeApp } from "@/lib/platform";
import { requestNativeNotifyPermission } from "@/lib/nativeBridge";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { buzz } from "./session";

/**
 * Asked once, right after the first flight has shown what a landing is: "shall we tell you next time?"
 * When it has nothing to ask, whatever it was given to stand in for shows instead.
 */
export function NoticeAsk({ children = null }: { children?: ReactNode }) {
  const { state, dispatch } = useApp();
  const { t } = useI18n();
  const s = state.settings;
  const [can, setCan] = useState(false);
  const [result, setResult] = useState<"on" | "denied" | null>(null);
  useEffect(() => setCan(isNativeApp() || (typeof Notification !== "undefined" && Notification.permission !== "denied")), []);
  const asking = can && state.ledger.length > 0 && !state.active && !s.lockNotice && !s.noticeAsked;
  if (!asking && !result) return <>{children}</>;

  const yes = async () => {
    buzz(12);
    let ok = false;
    try { ok = isNativeApp() ? await requestNativeNotifyPermission() : (await Notification.requestPermission()) === "granted"; } catch { /* blocked by the browser */ }
    setResult(ok ? "on" : "denied");
    dispatch({ type: "settings", patch: { noticeAsked: true, ...(ok ? { lockNotice: true } : {}) } });
  };
  const box = "rise rounded-2xl border border-line bg-card p-4";
  const row = "mt-3 flex flex-wrap gap-2", main = "tap min-h-11 rounded-xl bg-ink px-4 font-semibold text-paper", quiet = "tap min-h-11 px-3 font-semibold text-ink-soft";

  if (result) return (
    <section className={box} role="status" data-notice-ask={result}>
      <p className="font-bold">{t(result === "on" ? "ask.onTitle" : "ask.deniedTitle")}</p>
      <p className="mt-1 text-sm text-ink-soft">{result === "denied" ? t("companion.denied") : isNativeApp() ? t("ask.onNative") : t("ask.onWeb")}</p>
      <div className={row}>
        {result === "on" && !isNativeApp() && !s.cabinSound && <button type="button" data-ask-cabin="" className={main} onClick={() => { buzz(10); dispatch({ type: "settings", patch: { cabinSound: true } }); setResult(null); }}>{t("ask.cabin")}</button>}
        <button type="button" className={quiet} onClick={() => setResult(null)}>{t("common.close")}</button>
      </div>
    </section>
  );
  return (
    <section className={box} aria-labelledby="ask-title" data-notice-ask="ask">
      <p id="ask-title" className="font-bold">{t("ask.title")}</p>
      <p className="mt-1 text-sm text-ink-soft">{t("ask.body")}</p>
      <div className={row}>
        <button type="button" data-ask-yes="" onClick={yes} className={main}>{t("ask.yes")}</button>
        <button type="button" data-ask-no="" onClick={() => { buzz(6); dispatch({ type: "settings", patch: { noticeAsked: true } }); }} className={quiet}>{t("ask.no")}</button>
      </div>
    </section>
  );
}
