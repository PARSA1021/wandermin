"use client";
import { siteOrigin } from "@/lib/origin";
import { useEffect, useId, useRef, useState } from "react";
import { getCity } from "@/data";
import type { PassJob } from "@/features/art/jobs";
import { MAIL_NAME_MAX, MAIL_TEXT_MAX, mailPath } from "@/features/mail/mail";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { FlipCard, Handwriting, mailJob, type Card } from "./MailCard";
import { CheckIcon, SwapIcon } from "./MorphIcon";
import { useOnline } from "./StatusStack";
import { ArtImage } from "./ArtImage";
import { KeepPictures } from "./KeepPictures";
import type { LegPass } from "@/features/tickets/passes";
import { kakaoEnabled, loadKakao, sendToKakao } from "./kakao";
import { RecipientField } from "./Recipient";
import { buzz } from "./session";
import { toast } from "./toast";

/** Inside the phone app the page's own address only exists on that phone, so links use the public site. */

export const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
);

/** Write on a postcard and send it as a link. Shown in place of the sheet it was opened from. */
export function SendCard({ card, pass, log, onBack }: { card: Card; pass?: LegPass; log?: string; onBack: () => void }) {
  const { state, dispatch, timeZone } = useApp();
  const { t, name: tr, locale } = useI18n();
  const id = useId();
  const top = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  const [to, setTo] = useState(state.replyTo?.name ?? "");
  const [penName, setPenName] = useState(state.settings.penName);
  const [side, setSide] = useState(true);
  const [withPass, setWithPass] = useState(true);
  const ticket: PassJob | null = pass?.arrivedAt !== undefined ? { kind: "pass", input: { ...pass, name: penName } } : null;
  const [result, setResult] = useState<null | "copied" | "manual">(null);
  const [link, setLink] = useState("");
  const city = tr(getCity(card.cityId).name);
  const line = log?.trim();
  const online = useOnline();

  useEffect(() => { top.current?.closest(".sheet-panel")?.scrollTo({ top: 0 }); }, []);

  // offered where KakaoTalk is what people chat in
  const kakao = kakaoEnabled() && (locale === "ko" || timeZone === "Asia/Seoul");
  const [kakaoReady, setKakaoReady] = useState(false);
  useEffect(() => {
    if (!kakao || !online) return;
    let live = true;
    loadKakao().then(() => { if (live) setKakaoReady(true); }).catch(() => { if (live) setKakaoReady(false); });
    return () => { live = false; };
  }, [kakao, online]);

  const cardUrl = () => siteOrigin() + mailPath({ ...card, name: penName, message, to, ...(ticket && withPass ? { pass: { boardedAt: ticket.input.boardedAt, kmPerMinute: ticket.input.kmPerMinute, seq: ticket.input.seq ?? 1, crew: ticket.input.seatPref === "crew" } } : {}) }, locale);
  // what goes into the chat above the link: like the head of a letter, never the message itself
  const minutes = Math.max(1, Math.round(ticket ? ticket.input.minutesFlown : card.focusMinutes));
  const words = [to.trim() && t("to.onCard", { name: to.trim() }), t("mail.shareText", { city }), t("mail.shareMore", { minutes })].filter(Boolean).join("\n");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(!!navigator.share), []);
  const sent = () => {
    dispatch({ type: "settings", patch: { penName: penName.trim() } });
    dispatch({ type: "sent-to", name: to });
  };
  const sendKakao = () => {
    buzz([12, 40, 20]);
    try {
      sendToKakao({
        url: cardUrl(), imageUrl: `${siteOrigin()}/og/cards/${card.cityId}.png`,
        title: penName.trim() ? t("mail.arrivedFrom", { name: penName.trim(), city }) : t("mail.arrivedAnon", { city }),
        description: t("mail.kakaoBody"), button: t("mail.kakaoOpen"),
      });
      sent();
    } catch { toast(t("mail.kakaoFail"), { tone: "error" }); }
  };
  const send = async (copy = false) => {
    buzz([12, 40, 20]);
    const url = cardUrl();
    setLink(url);
    dispatch({ type: "settings", patch: { penName: penName.trim() } });
    if (navigator.share && !copy) {
      try { await navigator.share({ title: "AIRMIND", text: words, url }); sent(); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(`${words}\n\n${url}`); setResult("copied"); } catch { setResult("manual"); }
    sent();
  };

  return (
    <div ref={top} className="px-5 pb-6 pt-2 sm:p-7 wideland:grid wideland:grid-cols-2 wideland:gap-x-6 short:p-4">
      <div>
        <button type="button" onClick={onBack} className="tap -ml-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-ink-soft">← {t("mail.back")}</button>
        <h2 id="send-title" className="text-xl font-bold">{to.trim() ? t("to.composeTitle", { name: to.trim() }) : t("mail.composeTitle", { city })}</h2>
        <button type="button" onClick={() => setSide((s) => !s)} aria-label={side ? t("postcard.showFront") : t("postcard.showBack")} className="mt-3 block w-full rounded-lg text-left">
          <FlipCard card={card} flipped={side}><Handwriting message={message || t("mail.messagePlaceholder")} name={penName.trim()} to={to.trim()} /></FlipCard>
        </button>
      </div>
      <div className="mt-4 flex flex-col gap-3 wideland:mt-11">
        <RecipientField value={to} onChange={(v) => { setTo(v); setSide(true); setResult(null); }} />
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
        {ticket && (
          <button type="button" role="switch" aria-checked={withPass} data-with-pass="" onClick={() => { buzz(6); setWithPass((v) => !v); setResult(null); }} className={`tap flex items-center gap-3 rounded-xl border p-2.5 text-left ${withPass ? "border-accent bg-accent/10" : "border-line bg-paper"}`}>
            <ArtImage job={ticket} alt="" className={`w-28 shrink-0 ${withPass ? "" : "opacity-40"}`} />
            <span className="min-w-0 flex-1 text-sm font-semibold">{t("mail.withPass")}</span>
            <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs ${withPass ? "border-accent bg-accent text-paper" : "border-line"}`}>{withPass ? "✓" : ""}</span>
          </button>
        )}
        <button type="button" data-send="" data-magnetic="" disabled={!message.trim()} aria-describedby={message.trim() ? undefined : `${id}-why`} onClick={() => void send()}
          className="tap cta flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-lg font-bold text-paper disabled:opacity-40"><SwapIcon done={!!result} off={<SendIcon />} on={<CheckIcon />} />{t("mail.share")}</button>
        {canShare && (
          <button type="button" data-copy="" disabled={!message.trim()} onClick={() => void send(true)} className="tap min-h-12 rounded-2xl border border-ink px-4 font-semibold disabled:opacity-40">{t("mail.copy")}</button>
        )}
        {kakao && (
          <button type="button" data-send-kakao="" disabled={!message.trim() || !online || !kakaoReady} aria-describedby={message.trim() ? undefined : `${id}-why`} onClick={sendKakao}
            className="tap flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#fee500] px-4 font-bold text-black/85 disabled:opacity-40">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 4C6.8 4 2.8 7.2 2.8 11.2c0 2.6 1.7 4.8 4.3 6.1l-.8 3.1c-.1.4.3.6.6.4l3.7-2.5c.5.1.9.1 1.4.1 5.2 0 9.2-3.2 9.2-7.2S17.2 4 12 4z" /></svg>{t("mail.kakao")}</button>
        )}
        {!message.trim() && <p id={`${id}-why`} className="-mt-1 text-center text-xs font-semibold text-ink-soft">{t("ui.whyMessage")}</p>}
        {!online && <p className="rounded-xl border border-line bg-paper px-4 py-3 text-xs">{t("ui.offlineSend")}</p>}
        <div role="status" className="empty:hidden">
          {result && <p className="rounded-xl bg-ok/15 px-4 py-3 text-sm font-semibold">{result === "copied" ? `✓ ${t("mail.copied")}` : t("mail.copyFail")}</p>}
        </div>
        {result === "manual" && <input readOnly aria-label={t("mail.linkLabel")} value={link} onFocus={(e) => e.target.select()} className="min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-xs" />}
        {message.trim() && (
          <figure data-chat-preview="" className="rounded-2xl border border-line bg-paper-deep p-3">
            <figcaption className="text-xs font-bold text-ink-soft">{t("mail.previewLabel")}</figcaption>
            <div className="mt-2 max-w-72 overflow-hidden rounded-xl bg-card">
              <p className="whitespace-pre-line break-words px-3 py-2.5 text-sm leading-snug">{words}</p>
              <img src={`/og/cards/${card.cityId}.png`} alt="" width={1200} height={630} loading="lazy" className="block w-full" />
              <p className="truncate px-3 pt-2 text-sm font-bold">{t("mail.arrivedAnon", { city })}</p>
              <p className="truncate px-3 pb-2.5 text-xs text-ink-soft">{siteOrigin().replace(/^https?:\/\//, "")}</p>
            </div>
            <p className="mt-2 text-xs text-ink-soft">{t("mail.previewNote")}</p>
          </figure>
        )}
        <p className="text-xs text-ink-soft">{t("mail.privacy")}{kakao && ` ${t("mail.kakaoPrivacy")}`}</p>
        <KeepPictures card={mailJob(card)} pass={ticket} className="border-t border-line pt-3" />
      </div>
    </div>
  );
}
