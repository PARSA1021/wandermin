"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCity } from "@/data";
import { mailId, readMail, type Mail } from "@/features/mail/mail";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { FlipCard, Handwriting } from "./MailCard";
import { SendIcon } from "./SendCard";
import { buzz } from "./session";

/** What the person who got a postcard link sees: the card, the words on the back, and a way to answer. */
export function ReceivedCard({ cityId }: { cityId: string }) {
  const { state, dispatch } = useApp();
  const { t, name } = useI18n();
  const router = useRouter();
  // the words are in the part of the address only this browser sees
  const [mail, setMail] = useState<Mail | null | undefined>(undefined);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    let timer = 0;
    const read = () => {
      window.clearTimeout(timer);
      const m = readMail(cityId, window.location.hash);
      setMail(m); setFlipped(false);
      // show the picture first, then turn it over once so the message is never missed
      if (m?.message) timer = window.setTimeout(() => setFlipped(true), 2200);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => { window.removeEventListener("hashchange", read); window.clearTimeout(timer); };
  }, [cityId]);

  if (mail === undefined) return <div className="skeleton mx-auto mt-16 aspect-[240/164] w-full max-w-lg" aria-busy="true" />;
  const city = name(getCity(cityId).name);

  if (!mail) return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 pt-16 text-center">
      <h1 className="text-2xl font-bold">{t("mail.brokenTitle")}</h1>
      <p className="text-ink-soft">{t("mail.brokenBody")}</p>
      <button onClick={() => router.push("/")} className="tap min-h-12 rounded-xl bg-ink px-6 font-semibold text-paper">{t("mail.start")}</button>
    </div>
  );

  const kept = state.inbox.some((m) => m.id === mailId(mail));
  const reply = () => {
    buzz(20);
    dispatch({ type: "keep-mail", mail, now: Date.now() });
    dispatch({ type: "reply-to", name: mail.name });
    router.push(state.plan ? "/focus" : "/");
  };
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5 pb-6 pt-2 sm:pt-6">
      <h1 className="text-center text-2xl font-bold leading-snug sm:text-3xl">{mail.name ? t("mail.arrivedFrom", { name: mail.name, city }) : t("mail.arrivedAnon", { city })}</h1>
      <button type="button" data-flip="" aria-label={flipped ? t("postcard.showFront") : t("postcard.showBack")} onClick={() => { buzz(8); setFlipped((f) => !f); }} className="rise block w-full rounded-lg text-left">
        <FlipCard card={mail} flipped={flipped}><Handwriting message={mail.message || t("postcard.backGreeting", { city })} name={mail.name} /></FlipCard>
      </button>
      <div className="text-center text-sm text-ink-soft">
        <p>{t("mail.flipHint")}</p>
        <p className="mt-1">{t("mail.earned", { minutes: mail.focusMinutes, city })}</p>
      </div>
      <div className="flex flex-col gap-2">
        <button type="button" data-reply="" onClick={reply} className="tap flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-lg font-bold text-paper shadow-lg"><SendIcon />{t("mail.reply")}</button>
        <p className="text-center text-xs text-ink-soft">{t("mail.replyHint")}</p>
        <button type="button" data-keep="" disabled={kept} onClick={() => { buzz(10); dispatch({ type: "keep-mail", mail, now: Date.now() }); }}
          className="tap mt-2 min-h-12 rounded-xl border border-ink px-4 font-semibold disabled:border-line disabled:text-ink-soft">{kept ? `✓ ${t("mail.kept")}` : t("mail.keep")}</button>
      </div>
    </div>
  );
}
