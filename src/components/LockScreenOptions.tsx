"use client";
import { useState } from "react";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { useIsTouchDevice, isNativeApp } from "@/lib/platform";
import { requestNativeNotifyPermission } from "@/lib/nativeBridge";
import { cabin } from "./cabin";
import { isIOS, isStandalone } from "./InstallCard";

function Switch({ on, label, hint, onChange, note }: { on: boolean; label: string; hint: string; onChange: () => void; note?: string }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <div className="flex-1">
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-ink-soft">{hint}</p>
        {note && <p className="mt-1 text-sm text-accent" role="status">{note}</p>}
      </div>
      <button role="switch" aria-checked={on} aria-label={label} onClick={onChange}
        className={`relative mt-1 h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-ok" : "bg-line"}`}>
        <span className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-card shadow transition-transform ${on ? "translate-x-6" : ""}`} />
      </button>
    </div>
  );
}

/**
 * Flight audio + landing notification controls.
 * - `collapsible={false}` (Settings): cleanly separated Sound and Notification sections.
 * - `includeCabin={false}` (ActiveFlight): renders Notification toggle only (sound already lives in the Comfort Bar).
 */
export function LockScreenOptions({ collapsible = false, includeCabin = true }: { collapsible?: boolean; includeCabin?: boolean }) {
  const { state, dispatch } = useApp();
  const { t } = useI18n();
  const touch = useIsTouchDevice();
  const [note, setNote] = useState<string | undefined>();
  const s = state.settings;

  const toggleCabin = () => {
    const next = !s.cabinSound;
    dispatch({ type: "settings", patch: { cabinSound: next } });
    if (next && state.active && !state.active.pausedAt) cabin.start(s.cabinVolume, s.cabinMode); // must start inside the tap on iOS
    if (!next) cabin.stop();
  };

  const toggleNotice = async () => {
    setNote(undefined);
    if (s.lockNotice) { dispatch({ type: "settings", patch: { lockNotice: false } }); return; }
    if (isNativeApp()) {
      const granted = await requestNativeNotifyPermission();
      if (granted) dispatch({ type: "settings", patch: { lockNotice: true } });
      else setNote(t("companion.denied"));
      return;
    }
    if (typeof Notification === "undefined") { setNote(isIOS() && !isStandalone() ? t("companion.iosInstallFirst") : t("companion.unsupported")); return; }
    const result = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (result === "granted") dispatch({ type: "settings", patch: { lockNotice: true } });
    else setNote(t("companion.denied"));
  };

  const cabinHint = touch ? t("companion.cabinHint") : t("companion.cabinDesktopHint");
  const notifyHint = touch ? t("companion.notifyHint") : t("companion.notifyDesktopHint");

  const soundBlock = includeCabin ? (
    <>
      <Switch on={s.cabinSound} label={t("companion.cabin")} hint={cabinHint} onChange={toggleCabin} />
      {s.cabinSound && (
        <div className="flex flex-col gap-2.5 pb-3">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("focus.cabinAudioLabel")}>
            {(["jet", "night", "rain"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={s.cabinMode === m}
                onClick={() => { cabin.setMode(m); dispatch({ type: "settings", patch: { cabinMode: m } }); }}
                className={`tap min-h-9 rounded-full border px-3 text-xs font-semibold ${s.cabinMode === m ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft"}`}>
                {t(`focus.sound.${m}`)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="cabin-volume" className="text-xs font-semibold text-ink-soft">{t("companion.volume")}</label>
            <input id="cabin-volume" type="range" min={10} max={100} step={5} value={Math.round(s.cabinVolume * 100)}
              onChange={(e) => { const v = Number(e.target.value) / 100; cabin.setVolume(v); dispatch({ type: "settings", patch: { cabinVolume: v } }); }}
              className="h-2 flex-1 cursor-pointer accent-[var(--color-accent)]" />
            <span className="w-10 text-right text-xs font-semibold text-ink-soft tabular">{Math.round(s.cabinVolume * 100)}%</span>
          </div>
        </div>
      )}
    </>
  ) : null;

  const notifyBlock = (
    <Switch on={s.lockNotice} label={t("companion.notify")} hint={notifyHint} onChange={toggleNotice} note={note} />
  );

  if (!collapsible) {
    return (
      <div className="flex flex-col gap-4">
        {includeCabin && (
          <section className="rounded-3xl border border-line bg-card px-5 py-1">
            <p className="pt-4 text-xs font-bold uppercase tracking-wider text-ink-soft">{t("companion.soundSection")}</p>
            {soundBlock}
          </section>
        )}
        <section className="rounded-3xl border border-line bg-card px-5 py-1">
          <p className="pt-4 text-xs font-bold uppercase tracking-wider text-ink-soft">{t("companion.notifySection")}</p>
          {notifyBlock}
        </section>
      </div>
    );
  }

  const title = !includeCabin
    ? t("companion.notify")
    : touch
      ? t("companion.lockTitle")
      : t("companion.desktopTitle");

  const on = [includeCabin && s.cabinSound && t("companion.cabin"), s.lockNotice && t("companion.notify")].filter(Boolean) as string[];
  return (
    <details open={s.showLockOptions || !!note} onToggle={(e) => { const open = (e.currentTarget as HTMLDetailsElement).open; if (open !== s.showLockOptions) dispatch({ type: "settings", patch: { showLockOptions: open } }); }}
      className="group rounded-2xl border border-line bg-card px-4">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden">
        <span className="flex-1 text-sm font-semibold">{title}</span>
        <span className="text-xs text-ink-soft">{on.length ? `✓ ${includeCabin ? on.join(" · ") : t("common.on")}` : t("common.off")}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-ink-soft transition-transform group-open:rotate-180" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <div className="border-t border-line">
        {soundBlock}
        {includeCabin && <div className="border-t border-line" />}
        {notifyBlock}
      </div>
    </details>
  );
}
