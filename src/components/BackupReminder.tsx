"use client";
import { useApp } from "@/store/AppProvider";
import { backupDue } from "@/store/state";
import { useI18n } from "@/i18n/react";
import { saveBackup } from "./backup";
import { toast } from "./toast";

/** Shown on Home once enough flights exist only on this device; "Later" is respected for two weeks. */
export function BackupReminder({ now }: { now: number }) {
  const { state, dispatch } = useApp();
  const { t } = useI18n();
  if (!backupDue(state, now)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-4 text-sm" data-backup="">
      <p className="min-w-[14rem] flex-1">{t("backup.remind", { n: state.ledger.length })}</p>
      <button type="button" onClick={() => { saveBackup(state); dispatch({ type: "backup-saved", now: Date.now() }); toast(t("ui.backupSaved")); }} className="tap min-h-11 rounded-xl bg-ink px-4 font-semibold text-paper">{t("backup.save")}</button>
      <button type="button" onClick={() => dispatch({ type: "backup-snooze", now: Date.now() })} className="tap min-h-11 px-3 font-semibold text-ink-soft">{t("backup.later")}</button>
    </div>
  );
}
