"use client";
export interface Toast { id: number; text: string; tone: "ok" | "error"; action?: { label: string; run: () => void } }
let current: Toast | null = null, seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

/** Say one short thing about what just happened, optionally with a way to take it back. The newest wins. */
export function toast(text: string, opts: { tone?: Toast["tone"]; action?: Toast["action"] } = {}) {
  current = { id: ++seq, text, tone: opts.tone ?? "ok", action: opts.action };
  emit();
}
export function dismissToast(id?: number) { if (current && (id === undefined || current.id === id)) { current = null; emit(); } }
export const getToast = () => current;
export const onToast = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
