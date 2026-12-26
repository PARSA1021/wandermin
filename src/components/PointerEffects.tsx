"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/store/AppProvider";
import { motionOff } from "./motion";

const clamp = (n: number, m: number) => Math.max(-m, Math.min(m, n));

/**
 * One listener for every pointer and scroll effect, switched on by data attributes:
 *  - `data-magnetic`  the main button leans a few pixels towards the mouse, and its glow follows it
 *  - `data-cursor="…"` a word beside the mouse says what a click will do
 *  - `data-tilt`      a card turns slightly with the mouse
 *  - `data-parallax`  a picture drifts a little slower than the page (never more than 14 px)
 * Mouse effects need a real mouse. Nothing here runs during a focus session or with reduced motion.
 */
export function PointerEffects() {
  const { state } = useApp();
  const pathname = usePathname();
  const word = useRef<HTMLDivElement>(null);
  const quiet = !!state.active;

  useEffect(() => {
    if (quiet || motionOff()) return;
    let frame = 0;
    const drift = () => {
      frame = 0;
      document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => {
        const r = el.getBoundingClientRect(), shift = Number(el.style.translate.split(" ")[1]?.replace("px", "") ?? 0) || 0;
        const top = r.top - shift;
        if (top > innerHeight || top + r.height < 0) return;
        el.style.translate = `0 ${clamp(-Math.min(0, top - 80) * Number(el.dataset.parallax), 14).toFixed(1)}px`;
      });
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(drift); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => { el.style.translate = ""; }); };
  }, [quiet, pathname, state.settings.reduceMotion]);

  useEffect(() => {
    const label = word.current;
    if (quiet || !label || motionOff() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0, last: PointerEvent | null = null, held: HTMLElement | null = null, tilted: HTMLElement | null = null;
    const letGo = () => { if (held) held.style.translate = ""; held = null; };
    const flat = () => { if (tilted) tilted.style.transform = ""; tilted = null; };
    const run = () => {
      frame = 0;
      const e = last, on = e?.target instanceof Element ? e.target : null;
      if (!e || !on) return;
      const button = on.closest<HTMLElement>("[data-magnetic]:not(:disabled)");
      if (button !== held) letGo();
      if (button) {
        held = button;
        const r = button.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        button.style.translate = `${clamp((dx / r.width) * 12, 6).toFixed(1)}px ${clamp((dy / r.height) * 8, 4).toFixed(1)}px`;
        button.style.setProperty("--gx", `${(e.clientX - r.left).toFixed(0)}px`);
        button.style.setProperty("--gy", `${(e.clientY - r.top).toFixed(0)}px`);
      }
      const card = on.closest<HTMLElement>("[data-tilt]");
      if (card !== tilted) flat();
      if (card) {
        tilted = card;
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${clamp(-y * 7, 3.5).toFixed(2)}deg) rotateY(${clamp(x * 7, 3.5).toFixed(2)}deg)`;
      }
      const text = on.closest<HTMLElement>("[data-cursor]")?.dataset.cursor ?? "";
      if (text) { label.textContent = text; label.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - label.offsetWidth - 8)}px, ${Math.min(e.clientY + 18, innerHeight - 40)}px)`; }
      label.dataset.show = text ? "1" : "";
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(run); };
    const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") { last = e; queue(); } };
    const leave = () => { last = null; letGo(); flat(); label.dataset.show = ""; };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", leave);
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", leave, { passive: true, capture: true });
    return () => {
      document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerdown", leave);
      document.documentElement.removeEventListener("pointerleave", leave); window.removeEventListener("scroll", leave, { capture: true });
      cancelAnimationFrame(frame); leave();
    };
  }, [quiet, pathname, state.settings.reduceMotion]);

  return <div ref={word} aria-hidden="true" className="cursor-word" />;
}
