"use client";
import { getCity } from "@/data";
import type { PassJob, PostcardJob } from "@/features/art/jobs";
import { buildBoardingPass } from "@/features/tickets/boarding-pass-content";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { BottomSheet } from "./BottomSheet";
import { KeepPictures } from "./KeepPictures";

/** One boarding pass, large, with its own save and share — alone or together with the postcard it earned. */
export function PassViewer({ pass, card, onClose }: { pass: PassJob | null; card: PostcardJob | null; onClose: () => void }) {
  const { t, name, fmt } = useI18n();
  const p = pass ? buildBoardingPass(pass.input) : null;
  return (
    <BottomSheet open={!!pass} onClose={onClose} labelledBy="pass-title" wide>
      {pass && p && (
        <div className="flex flex-col gap-4 px-5 pb-6 pt-2 sm:p-7" data-pass-viewer="">
          <div>
            <h2 id="pass-title" className="text-xl font-bold">{name(getCity(pass.input.fromId).name)} → {name(getCity(pass.input.toId).name)}</h2>
            <p className="mt-1 text-sm text-ink-soft tabular">{p.flight} · {p.year}.{p.date} · {fmt(p.km)} km</p>
          </div>
          <ArtImage eager job={pass} alt={`${p.flight} ${p.from.name} → ${p.to.name}, ${p.day}, ${p.seat}`} />
          {p.passenger === "TRAVELLER" && <p className="text-xs text-ink-soft">{t("keep.nameHint")}</p>}
          <KeepPictures card={card} pass={pass} initial="pass" />
          <button type="button" onClick={onClose} className="tap min-h-12 rounded-xl bg-ink px-5 font-semibold text-paper">{t("common.close")}</button>
        </div>
      )}
    </BottomSheet>
  );
}
