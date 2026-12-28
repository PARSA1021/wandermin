"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { afterLayersClosed } from "@/components/backStack";
import { getCity } from "@/data";
import { blockMinutes } from "@/features/travel/time";
import { SPEED_RATES } from "@/config/travel";
import { PRESET_MINUTES } from "@/features/focus/timer";
import { LOCALE_LABELS, SUPPORTED_LOCALES, type Locale } from "@/i18n";
import { RECOVERED_KEY, useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { FlightBooking } from "@/components/FlightBooking";
import { InstallCard } from "@/components/InstallCard";
import { LockScreenOptions } from "@/components/LockScreenOptions";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { HowItWorksSheet } from "@/components/HowItWorks";
import { downloadText, fileDay, saveBackup } from "@/components/backup";
import { buzz } from "@/components/session";
import { SlidingIndicator } from "@/components/SlidingIndicator";
import { toast } from "@/components/toast";
import { AboutApp } from "@/components/AboutApp";
import { parseBackup, type AppState } from "@/store/state";

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-line py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      {hint ? <span className="flex flex-col gap-0.5 sm:max-w-[55%]"><span className="font-semibold">{title}</span><span className="text-xs text-ink-soft">{hint}</span></span> : <span className="font-semibold">{title}</span>}
      {children}
    </div>
  );
}

export default function ProfilePage() {
  const { state, dispatch } = useApp();
  const { t, name, fmt, date } = useI18n();
  const s = state.settings;
  const sessionKm = s.defaultMinutes * SPEED_RATES[s.speedMode];
  const dailySessions = Math.max(1, Math.round((s.dailyGoalMinutes / s.defaultMinutes) * 10) / 10);
  const [confirmReset, setConfirmReset] = useState(false);
  const router = useRouter();
  /** Start over: clear the trip and take the user straight to the welcome screen to plan a new one. */
  const startOver = () => {
    dispatch({ type: "reset" });
    // wait for the confirm sheet's history entry to go, then replace this page with the welcome screen
    setTimeout(() => afterLayersClosed(() => router.replace("/")), 0);
  };
  const [showIntro, setShowIntro] = useState(false);
  const [pending, setPending] = useState<AppState | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pickBackup = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (fileRef.current) fileRef.current.value = "";
    if (!parsed) { setImportMsg(t("profile.importInvalid")); buzz([30, 60, 30]); return; }
    setImportMsg(null); setPending(parsed);
  };
  const exportData = () => { saveBackup(state); dispatch({ type: "backup-saved", now: Date.now() }); toast(t("ui.backupSaved")); };
  // saved data the app could not read is kept aside (never silently lost); offer it as a file
  const [unreadable, setUnreadable] = useState<string | null>(null);
  useEffect(() => { try { setUnreadable(localStorage.getItem(RECOVERED_KEY)); } catch { /* storage blocked */ } }, []);
  const saveUnreadable = () => { if (unreadable) downloadText(unreadable, `airmind-unreadable-${fileDay()}.json`); };
  const forgetUnreadable = () => { try { localStorage.removeItem(RECOVERED_KEY); } catch { /* ignore */ } setUnreadable(null); };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold sm:text-3xl">{t("nav.profile")}</h1>
      <section className="rounded-3xl border border-line bg-card px-5">
        <Row title={t("profile.language")}>
          <select aria-label={t("profile.language")} value={s.locale ?? ""} onChange={(e) => dispatch({ type: "settings", patch: { locale: (e.target.value || null) as Locale | null } })}
            className="min-h-11 rounded-xl border border-line bg-paper px-3">
            <option value="">{t("profile.auto")}</option>
            {SUPPORTED_LOCALES.map((l) => <option key={l} value={l}>{LOCALE_LABELS[l]}</option>)}
          </select>
        </Row>
        <Row title={t("settings.theme")}>
          <div role="radiogroup" aria-label={t("settings.theme")} className="relative flex overflow-hidden rounded-xl border border-line text-sm font-semibold">
            <SlidingIndicator className="bg-ink" />
            {(["system", "light", "dark"] as const).map((v) => (
              <button key={v} role="radio" aria-checked={s.theme === v} onClick={() => dispatch({ type: "settings", patch: { theme: v } })}
                className={`relative min-h-11 flex-1 whitespace-nowrap px-4 max-[359px]:px-2 max-[359px]:text-sm ${s.theme === v ? "text-paper" : "text-ink-soft"}`}>{t(`theme.${v}`)}</button>
            ))}
          </div>
        </Row>
        <Row title={t("profile.defaultMinutes")}>
          <select aria-label={t("profile.defaultMinutes")} value={s.defaultMinutes} onChange={(e) => dispatch({ type: "settings", patch: { defaultMinutes: Number(e.target.value) } })}
            className="min-h-11 rounded-xl border border-line bg-paper px-3 tabular">
            {[...new Set([...PRESET_MINUTES, s.defaultMinutes])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>{t("timer.duration", { count: m })}</option>
            ))}
          </select>
        </Row>
        <Row title={t("settings.seatPref")} hint={t("settings.seatPrefHint")}>
          <div role="radiogroup" aria-label={t("settings.seatPref")} className="flex flex-wrap gap-1.5">
            {(["window", "crew"] as const).map((pref) => (
              <button key={pref} role="radio" aria-checked={s.seatPref === pref} onClick={() => dispatch({ type: "settings", patch: { seatPref: pref } })}
                className={`min-h-10 rounded-full border px-3.5 text-xs font-semibold ${s.seatPref === pref ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft"}`}>
                {t(`settings.seat.${pref}`)}
              </button>
            ))}
          </div>
        </Row>
        {s.seatPref === "crew" && (
          <ul className="grid gap-1.5 border-b border-line py-3 text-sm text-ink-soft sm:grid-cols-2" data-crew-list="">
            {(["home", "flight", "arrival", "log"] as const).map((k) => <li key={k}><b className="text-ink">{t(`crew.what.${k}.title`)}</b> {t(`crew.what.${k}.body`)}</li>)}
          </ul>
        )}
      </section>
      <LockScreenOptions />
      <details className="group rounded-3xl border border-line bg-card px-5" data-more-settings="">
        <summary className="tap flex min-h-14 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">{t("settings.more")}<span aria-hidden="true" className="text-ink-soft transition-transform group-open:rotate-90">›</span></summary>
        <Row title={t("rewards.dailyGoalLabel")}>
          <div role="radiogroup" aria-label={t("rewards.dailyGoalLabel")} className="flex flex-wrap gap-1.5">
            {([25, 50, 75, 100, 120] as const).map((g) => (
              <button key={g} role="radio" aria-checked={s.dailyGoalMinutes === g} onClick={() => dispatch({ type: "settings", patch: { dailyGoalMinutes: g } })}
                className={`min-h-10 rounded-full border px-3 text-xs font-semibold tabular ${s.dailyGoalMinutes === g ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft"}`}>
                {t("timer.duration", { count: g })}
              </button>
            ))}
          </div>
        </Row>
        <Row title={t("speed.label")}>
          <div role="radiogroup" aria-label={t("speed.label")} className="flex flex-wrap gap-1.5">
            {(["express", "real"] as const).map((m) => (
              <button key={m} role="radio" aria-checked={s.speedMode === m} onClick={() => dispatch({ type: "settings", patch: { speedMode: m } })}
                className={`min-h-10 rounded-xl border px-3 py-1.5 text-left text-xs font-semibold ${s.speedMode === m ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft"}`}>
                <span className="block">{t(`speed.${m}.name`)}</span>
                <span className="text-xs font-normal opacity-80">{t(`speed.${m}.short`, { time: t("timer.duration", { count: blockMinutes("seoul", "tokyo") }) })}</span>
              </button>
            ))}
          </div>
        </Row>
        <div className="mb-3 rounded-2xl border border-line bg-paper px-4 py-3 text-xs text-ink-soft tabular">
          {s.speedMode === "real" ? t("speed.realHint") : t("profile.flightPreview", { minutes: s.defaultMinutes, km: fmt(sessionKm), goal: s.dailyGoalMinutes, sessions: dailySessions })}
        </div>
        <Row title={t("settings.autoBreak")}>
          <button role="switch" aria-checked={s.autoBreak} onClick={() => dispatch({ type: "settings", patch: { autoBreak: !s.autoBreak } })}
            className={`min-h-11 rounded-full px-5 font-semibold ${s.autoBreak ? "bg-ink text-paper" : "border border-line"}`}>{s.autoBreak ? t("common.on") : t("common.off")}</button>
        </Row>
        <Row title={t("settings.reduceMotion")}>
          <button role="switch" aria-checked={s.reduceMotion} onClick={() => dispatch({ type: "settings", patch: { reduceMotion: !s.reduceMotion } })}
            className={`min-h-11 rounded-full px-5 font-semibold ${s.reduceMotion ? "bg-ink text-paper" : "border border-line"}`}>{s.reduceMotion ? t("common.on") : t("common.off")}</button>
        </Row>
        <Row title={t("settings.departure")}>
          <span className="text-sm text-ink-soft sm:max-w-xs sm:text-right">
            {state.plan ? (state.ledger.length ? t("profile.departureLocked", { city: name(getCity(state.plan.departureId).name) }) : name(getCity(state.plan.departureId).name)) : "—"}
          </span>
        </Row>
        {state.plan && state.ledger.length === 0 && (
          <div className="pb-4"><button onClick={startOver} className="tap min-h-11 rounded-xl border border-ink px-4 text-sm font-semibold">{t("travel.chooseDeparture")}</button></div>
        )}
      </details>
      <FlightBooking />

      <button onClick={() => setShowIntro(true)} className="tap flex min-h-14 items-center justify-between rounded-2xl border border-line bg-card px-5 text-left font-semibold">
        {t("welcome.howItWorks")}<span aria-hidden="true" className="text-ink-soft">›</span>
      </button>
      <HowItWorksSheet open={showIntro} onClose={() => setShowIntro(false)} />
      <InstallCard />
      <section id="data" className="scroll-mt-6 rounded-3xl border border-line bg-card p-5">
        <h2 className="text-lg font-bold">{t("profile.data")}</h2>
        {unreadable && (
          <div className="mt-3 rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm" data-unreadable="">
            <p className="font-semibold">{t("profile.unreadableTitle")}</p>
            <p className="mt-1 text-ink-soft">{t("profile.unreadableBody")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={saveUnreadable} className="tap min-h-11 rounded-xl bg-ink px-4 font-semibold text-paper">{t("profile.unreadableSave")}</button>
              <button onClick={forgetUnreadable} className="tap min-h-11 rounded-xl px-4 font-semibold text-ink-soft underline underline-offset-4">{t("profile.unreadableForget")}</button>
            </div>
          </div>
        )}
        <p className="mt-1 text-sm text-ink-soft">{t("profile.dataBody")}</p>
        <p className="mt-2 text-sm font-semibold">{state.backup.savedAt ? t("backup.last", { date: date(state.backup.savedAt, undefined, { dateStyle: "medium" }) }) : t("backup.never")}</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button onClick={exportData} className="tap min-h-11 rounded-xl border border-line bg-paper px-4 text-sm font-semibold">{t("profile.export")}</button>
          <button onClick={() => fileRef.current?.click()} className="tap min-h-11 rounded-xl border border-line bg-paper px-4 text-sm font-semibold">{t("profile.import")}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" data-testid="backup-file" onChange={(e) => pickBackup(e.target.files?.[0])} />
          <button onClick={() => setConfirmReset(true)} className="tap min-h-11 rounded-xl border border-accent px-4 text-sm font-semibold text-accent sm:ml-auto">{t("profile.reset")}</button>
        </div>
        {importMsg && <p role="alert" className="mt-3 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm font-semibold">{importMsg} <span className="font-normal text-ink-soft">{t("ui.importHint")}</span></p>}
      </section>
      <AboutApp />
      <ConfirmSheet open={!!pending} title={t("profile.import")} body={t("profile.importConfirm")}
        confirmLabel={t("profile.importAction")} cancelLabel={t("common.cancel")} onCancel={() => setPending(null)}
        onConfirm={() => { if (pending) dispatch({ type: "import", state: pending }); setPending(null); setImportMsg(null); toast(t("profile.importDone")); }} />
      <ConfirmSheet open={confirmReset} title={t("profile.reset")} body={t("profile.resetConfirm")} destructive
        confirmLabel={t("profile.reset")} cancelLabel={t("common.cancel")} onCancel={() => setConfirmReset(false)}
        onConfirm={() => { setConfirmReset(false); startOver(); }} />
    </div>
  );
}
