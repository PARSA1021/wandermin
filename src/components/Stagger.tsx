"use client";
import { useEffect, useRef, type HTMLAttributes } from "react";
import { motionOff } from "./motion";

/**
 * A list whose items rise in one after another as they scroll into view, once each. Items are never
 * hidden up front: without scripting support, or with reduced motion, the list is simply there.
 */
export function Stagger(props: HTMLAttributes<HTMLUListElement>) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = ref.current;
    if (!list || motionOff() || typeof IntersectionObserver === "undefined" || !list.animate) return;
    let left = 12; // the first dozen set the tone; animating a long list all the way down only costs frames
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e, i) => {
        io.unobserve(e.target);
        if (left-- <= 0) { io.disconnect(); return; }
        e.target.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: Math.min(i, 7) * 45, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      });
    });
    const watch = (n: Node) => { if (n instanceof HTMLElement && left > 0) io.observe(n); };
    [...list.children].forEach(watch);
    const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(watch)));
    mo.observe(list, { childList: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
  return <ul ref={ref} {...props} />;
}
