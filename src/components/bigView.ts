"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * The flight filling the whole screen, for a tablet on a stand or a second monitor. The layout is plain CSS on
 * `html[data-big]`; real fullscreen is added where the browser has it (an iPhone does not, and still gets the layout).
 */
export function useBigView(): [boolean, () => void] {
  const [big, setBig] = useState(false);
  const toggle = useCallback(() => {
    if (big) { if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {}); }
    else void document.documentElement.requestFullscreen?.().catch(() => {});
    setBig(!big);
  }, [big]);
  useEffect(() => {
    if (!big) return;
    const root = document.documentElement;
    root.dataset.big = "";
    window.scrollTo(0, 0);
    const onChange = () => { if (!document.fullscreenElement) setBig(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.fullscreenElement && !document.querySelector('[role="alertdialog"]')) setBig(false); };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => { delete root.dataset.big; document.removeEventListener("fullscreenchange", onChange); window.removeEventListener("keydown", onKey); };
  }, [big]);
  // landed or left the flight: hand the screen back
  useEffect(() => () => { if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {}); }, []);
  return [big, toggle];
}
