"use client";
import { useEffect, useId, useState } from "react";
import { getCity } from "@/data";
import type { PassJob, PostcardJob } from "@/features/art/jobs";
import { useI18n } from "@/i18n/react";
import { artPngFile, canShareImages, saveFile, shareFile } from "./artClient";
import { buzz } from "./session";
import { toast } from "./toast";

type What = "card" | "pass" | "both";

/** Save or share the postcard, its boarding pass, or the two together as one picture. */
export function KeepPictures({ card, pass, initial, className = "" }: { card: PostcardJob | null; pass: PassJob | null; initial?: What; className?: string }) {
  const { t, name } = useI18n();
  const id = useId();
  const options: What[] = card && pass ? ["card", "pass", "both"] : card ? ["card"] : pass ? ["pass"] : [];
  const [picked, setPicked] = useState<What>(initial ?? options[0] ?? "card");
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  useEffect(() => setSharing(canShareImages()), []);
  if (!options.length) return null;
  const what = options.includes(picked) ? picked : options[0]!;
  const cityId = card?.cityId ?? pass!.input.toId;

  const run = async (how: "save" | "share") => {
    setBusy(true); buzz(10);
    try {
      const jobs = what === "both" ? [pass!, card!] : [what === "pass" ? pass! : card!];
      const file = await artPngFile(jobs, `airmind-${cityId}-${what === "card" ? "postcard" : what === "pass" ? "boarding-pass" : "set"}`);
      if (how === "save") { saveFile(file); toast(t(`keep.saved.${what}`)); }
      else await shareFile(file, t(`keep.text.${what}`, { city: name(getCity(cityId).name) }));
    } catch { toast(t("ui.imageFailed"), { tone: "error" }); } finally { setBusy(false); }
  };

  return (
    <div className={className} data-keep-pictures="">
      <p id={`${id}-l`} className="text-sm font-bold">{t("keep.title")}</p>
      {options.length > 1 && (
        <div role="radiogroup" aria-labelledby={`${id}-l`} className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-line bg-paper p-1">
          {options.map((o) => (
            <button key={o} type="button" role="radio" aria-checked={what === o} data-what={o} onClick={() => { buzz(6); setPicked(o); }}
              className={`tap min-h-10 rounded-lg px-1 text-sm font-semibold ${what === o ? "bg-ink text-paper" : "text-ink-soft"}`}>{t(`keep.what.${o}`)}</button>
          ))}
        </div>
      )}
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={busy} data-save-picture="" onClick={() => run("save")} className="tap flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-ink px-3 font-semibold disabled:opacity-50">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 20h14" /></svg>{t("keep.save")}
        </button>
        {sharing && (
          <button type="button" disabled={busy} data-share-picture="" onClick={() => run("share")} className="tap flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-ink px-3 font-semibold disabled:opacity-50">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>{t("keep.share")}
          </button>
        )}
      </div>
    </div>
  );
}
