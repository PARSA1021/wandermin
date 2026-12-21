"use client";
import { useEffect, useLayoutEffect, useRef } from "react";

const CURRENT = '[aria-selected="true"], [aria-checked="true"], [aria-current="page"], [aria-pressed="true"]';

/**
 * The highlight behind the chosen item of a tab bar or chip row: it slides to the new choice instead of
 * blinking there. Put it first inside a `relative` container; it finds the chosen item by its ARIA state
 * (or the `[data-slide]` part inside it), so what is highlighted and what is announced always agree.
 */
export function SlidingIndicator({ className }: { className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const place = () => {
    const el = ref.current, box = el?.parentElement;
    if (!el || !box) return;
    const chosen = box.querySelector<HTMLElement>(CURRENT), target = chosen?.querySelector<HTMLElement>("[data-slide]") ?? chosen;
    if (!target || !target.offsetWidth) { el.style.opacity = "0"; el.dataset.placed = ""; return; }
    const a = target.getBoundingClientRect(), b = box.getBoundingClientRect();
    const first = !el.dataset.placed;
    if (first) el.style.transition = "none";
    el.style.width = `${target.offsetWidth}px`;
    el.style.height = `${target.offsetHeight}px`;
    el.style.transform = `translate(${a.left - b.left - box.clientLeft + box.scrollLeft}px, ${a.top - b.top - box.clientTop + box.scrollTop}px)`;
    el.style.opacity = "1";
    if (first) { void el.offsetWidth; el.style.transition = ""; el.dataset.placed = "1"; }
  };
  useLayoutEffect(place);
  useEffect(() => {
    const box = ref.current?.parentElement;
    if (!box || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(place);
    ro.observe(box);
    const mo = new MutationObserver(place); // the choice can change without this component rendering again
    mo.observe(box, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "aria-checked", "aria-current", "aria-pressed"] });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);
  return <span ref={ref} aria-hidden="true" className={`slide-indicator ${className}`} />;
}
