"use client";
import type { AppState } from "@/store/state";

export function downloadText(text: string, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
export const fileDay = () => new Date().toISOString().slice(0, 10);
export const saveBackup = (state: AppState) => downloadText(JSON.stringify(state, null, 2), `airmind-backup-${fileDay()}.json`);
