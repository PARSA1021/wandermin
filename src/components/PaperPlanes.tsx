"use client";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { motionOff } from "./motion";
import { buzz } from "./session";
import { toast } from "./toast";

const EVENT = "pm-planes";
let taps: number[] = [];
/** Five quick taps on the name (or the version number in Settings) let the stowaways out. */
export function secretTap() {
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 2500), now];
  if (taps.length >= 5) { taps = []; window.dispatchEvent(new Event(EVENT)); }
}

/** A small secret: a flock of paper planes crosses the screen. Typing "airmind" works too. Never during a session. */
export function PaperPlanes() {
  const { state } = useApp();
  const { t } = useI18n();
  const [run, setRun] = useState(0);
  const flying = useRef(false);
  flying.current = !!state.active;
  useEffect(() => {
    let typed = "";
    const go = () => {
      if (flying.current) return;
      buzz([10, 60, 10, 60, 20]);
      toast(t("ui.egg"));
      if (!motionOff()) setRun((n) => n + 1);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      typed = (typed + e.key.toLowerCase()).slice(-7);
      if (typed === "airmind") { typed = ""; go(); }
    };
    window.addEventListener(EVENT, go); window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener(EVENT, go); window.removeEventListener("keydown", onKey); };
  }, [t]);
  useEffect(() => { if (!run) return; const id = setTimeout(() => setRun(0), 4200); return () => clearTimeout(id); }, [run]);
  if (!run) return null;
  return (
    <div key={run} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" data-planes="">
      {Array.from({ length: 9 }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className="paper-plane" style={{ top: `${22 + ((i * 37) % 62)}%`, width: 26 + (i % 3) * 12, animationDelay: `${i * 0.17}s` }}>
          <path d="M2 12 22 3l-6 18-4.5-7z" fill={["#fbf3df", "#f4d9c8", "#dfe7f4"][i % 3]} stroke="#283152" strokeWidth="1" strokeLinejoin="round" /><path d="M22 3 11.5 14v5l2.6-3" fill={["#c8322a", "#3a5a9a", "#e2d3ae"][i % 3]} stroke="#283152" strokeWidth="1" strokeLinejoin="round" />
        </svg>
      ))}
    </div>
  );
}
