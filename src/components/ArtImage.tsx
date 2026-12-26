"use client";
import { useEffect, useRef, useState } from "react";
import { artKey, type ArtJob } from "@/features/art/jobs";
import { useI18n } from "@/i18n/react";
import { artUrl } from "./artClient";

const RATIO: Record<ArtJob["kind"], string> = { postcard: "240 / 164", pass: "252 / 100", stamp: "52 / 38" };

/**
 * A postcard or boarding pass as a crisp pixel-art image. Drawn off the main thread, only when it
 * scrolls near the screen; keeps showing the previous image while a live pass updates.
 */
export function ArtImage({ job, alt, className = "", eager = false }: { job: ArtJob; alt: string; className?: string; eager?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(eager);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { t } = useI18n();
  const key = artKey(job);

  useEffect(() => {
    if (visible || !box.current) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setVisible(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    artUrl(job).then((u) => { if (live) { setSrc(u); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [visible, key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={box} className={`relative overflow-hidden ${className}`} style={{ aspectRatio: RATIO[job.kind] }}>
      {src ? (
        <img src={src} alt={alt} draggable={false} decoding="async" className="pixelated block h-full w-full select-none" />
      ) : failed ? (
        // may sit inside a button already, so it is a plain element with its own key handling
        <span role="button" tabIndex={0} data-art-error="" onClick={(e) => { e.stopPropagation(); e.preventDefault(); setFailed(false); setAttempt((n) => n + 1); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); setFailed(false); setAttempt((n) => n + 1); } }}
          className="art-skeleton flex h-full w-full flex-col items-center justify-center gap-1 text-center text-xs font-semibold text-ink-soft"><span aria-hidden="true" className="text-lg">↻</span>{t("ui.artRetry")}</span>
      ) : (
        <div role="img" aria-label={alt} className="art-skeleton h-full w-full" />
      )}
    </div>
  );
}
