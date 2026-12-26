"use client";
import { CARD_STYLES } from "@/features/postcards/styles";
import type { PostcardJob } from "@/features/art/jobs";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { buzz } from "./session";

/** Four printings of the same card, shown as they will look; the choice stays with this postcard. */
export function CardStylePicker({ sessionId, job, className = "" }: { sessionId: string; job: PostcardJob; className?: string }) {
  const { dispatch } = useApp();
  const { t } = useI18n();
  const now = job.style ?? "classic";
  return (
    <div className={className} data-style-picker="">
      <p className="text-sm font-bold" id={`style-${sessionId}`}>{t("card.style")}</p>
      <div role="radiogroup" aria-labelledby={`style-${sessionId}`} className="mt-2 grid grid-cols-4 gap-2">
        {CARD_STYLES.map((style) => (
          <button key={style} type="button" role="radio" aria-checked={now === style} data-style={style}
            onClick={() => { buzz(8); dispatch({ type: "card-style", sessionId, style }); }}
            className={`tap rounded-lg border-2 p-0.5 text-center ${now === style ? "border-accent" : "border-transparent"}`}>
            <ArtImage job={{ ...job, style }} alt="" className="rounded" />
            <span className={`mt-1 block text-[11px] leading-tight ${now === style ? "font-bold text-ink" : "text-ink-soft"}`}>{t(`card.styles.${style}`)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
