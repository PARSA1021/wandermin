"use client";
import { useEffect, useId, useRef, useState } from "react";
import { getCity } from "@/data";
import { MAIL_NAME_MAX, MAIL_TEXT_MAX, mailPath, type Mail } from "@/features/mail/mail";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { isCapacitorNative } from "@/lib/nativeBridge";
import { FlipCard, Handwriting, mailJob } from "./MailCard";
import { CheckIcon, SwapIcon } from "./MorphIcon";
import { useOnline } from "./StatusStack";
import { ShareButton } from "./PostcardViewer";
import { buzz } from "./session";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://wandermin.vercel.app").replace(/\/$/, "");
/** Inside the phone app the page's own address only exists on that phone, so links use the public site. */
const siteOrigin = () => (isCapacitorNative() ? SITE : window.location.origin);

export const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
);

/** Write on a postcard and send it as a link. Shown in place of the sheet it was opened from. */
export function SendCard({ card, log, onBack }: { card: Pick<Mail, "cityId" | "fromId" | "arrivedAt" | "focusMinutes">; log?: string; onBack: () => void }) {
  const { state, dispatch } = useApp();
  const { t, name: tr } = useI18n();
  const id = useId();
  const top = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  const [penName, setPenName] = useState(state.settings.penName);
  const [side, setSide] = useState(true);
  const [result, setResult] = useState<null | "copied" | "manual">(null);
  const [link, setLink] = useState("");
  const city = tr(getCity(card.cityId).name);
  const line = log?.trim();
  const online = useOnline();

  useEffect(() => { top.current?.closest(".sheet-panel")?.scrollTo({ top: 0 }); }, []);

  const send = async () => {
    buzz([12, 40, 20]);
    const url = siteOrigin() + mailPath({ ...card, name: penName, message });
    setLink(url);
    dispatch({ type: "settings", patch: { penName: penName.trim() } });
    const sent = () => { if (state.replyTo) dispatch({ type: "reply-to", name: null }); };
    if (navigator.share) {
      try { await navigator.share({ title: "AIRMIND", text: t("mail.shareText", { city }), url }); sent(); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setResult("copied"); } catch { setResult("manual"); }
    sent();
  };

  return (
    <div ref={top} className="px-5 pb-6 pt-2 sm:p-7 wideland:grid wideland:grid-cols-2 wideland:gap-x-6 short:p-4">
      <div>
        <button type="button" onClick={onBack} className="tap -ml-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-ink-soft">← {t("mail.back")}</button>
        <h2 id="send-title" className="text-xl font-bold">{t("mail.composeTitle", { city })}</h2>
        <button type="button" onClick={() => setSide((s) => !s)} aria-label={side ? t("postcard.showFront") : t("postcard.showBack")} className="mt-3 block w-full rounded-lg text-left">
          <FlipCard card={card} flipped={side}><Handwriting message={message || t("mail.messagePlaceholder")} name={penName.trim()} /></FlipCard>
        </button>
      </div>
      <div className="mt-4 flex flex-col gap-3 wideland:mt-11">
        <div>
          <div className="flex min-h-9 items-center justify-between gap-2">
            <label htmlFor={`${id}-m`} className="text-sm font-bold">{t("mail.message")}</label>
            {line && !message.includes(line) && (
              <button type="button" onClick={() => { buzz(6); setSide(true); setMessage((m) => [...`${m} ${line}`.trim()].slice(0, MAIL_TEXT_MAX).join("")); }}
                className="tap min-h-9 rounded-full border border-line bg-paper px-3 text-xs font-semibold text-ink-soft">+ {t("mail.useLog")}</button>
            )}
          </div>
          <textarea id={`${id}-m`} rows={2} value={message} maxLength={MAIL_TEXT_MAX} placeholder={t("mail.messagePlaceholder")}
            onFocus={() => setSide(true)} onChange={(e) => { setMessage(e.target.value.replace(/\n/g, " ")); setResult(null); }}
            className="mt-1 w-full resize-none rounded-xl border border-line bg-paper px-4 py-3" />
          <p className="text-right text-xs text-ink-soft tabular" aria-hidden="true">{[...message].length}/{MAIL_TEXT_MAX}</p>
        </div>
        <div>
          <label htmlFor={`${id}-n`} className="text-sm font-bold">{t("mail.name")}</label>
          <input id={`${id}-n`} value={penName} maxLength={MAIL_NAME_MAX} placeholder={t("mail.namePlaceholder")} autoComplete="nickname"
            onFocus={() => setSide(true)} onChange={(e) => { setPenName(e.target.value); setResult(null); }}
            className="mt-1 min-h-12 w-full rounded-xl border border-line bg-paper px-4" />
        </div>
        <button type="button" data-send="" data-magnetic="" disabled={!message.trim()} aria-describedby={message.trim() ? undefined : `${id}-why`} onClick={send}
          className="tap cta flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-lg font-bold text-paper disabled:opacity-40"><SwapIcon done={!!result} off={<SendIcon />} on={<CheckIcon />} />{t("mail.share")}</button>
        {!message.trim() && <p id={`${id}-why`} className="-mt-1 text-center text-xs font-semibold text-ink-soft">{t("ui.whyMessage")}</p>}
        {!online && <p className="rounded-xl border border-line bg-paper px-4 py-3 text-xs">{t("ui.offlineSend")}</p>}
        <div role="status" className="empty:hidden">
          {result && <p className="rounded-xl bg-ok/15 px-4 py-3 text-sm font-semibold">{result === "copied" ? `✓ ${t("mail.copied")}` : t("mail.copyFail")}</p>}
        </div>
        {result === "manual" && <input readOnly aria-label={t("mail.linkLabel")} value={link} onFocus={(e) => e.target.select()} className="min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-xs" />}
        <p className="text-xs text-ink-soft">{t("mail.privacy")}</p>
        <ShareButton job={mailJob(card)} label={t("mail.image")} />
      </div>
    </div>
  );
}
