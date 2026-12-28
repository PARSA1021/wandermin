"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCity } from "@/data";
import { paceOf, pathMinutes } from "@/features/travel/time";
import { suggestNext } from "@/features/travel/graph";
import { mailId, readMail, type Mail } from "@/features/mail/mail";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { FlipCard, Handwriting, mailPassJob } from "./MailCard";
import { SendIcon } from "./SendCard";
import { CheckIcon, SwapIcon } from "./MorphIcon";
import { StateCard } from "./PixelArt";
import { guessDeparture } from "./Onboarding";
import { buzz, startSession } from "./session";
import { toast } from "./toast";

const BoxIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h16v11H4zM4 9l2.5-5h11L20 9M12 4v5" /></svg>;

/** What the person who got a postcard link sees: the card, the words on the back, and a way to answer. */
export function ReceivedCard({ cityId }: { cityId: string }) {
  const { state, dispatch, timeZone } = useApp();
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
    <div className="mx-auto max-w-md pt-10 text-center">
      <StateCard bare heading="h1" art="torn" title={t("mail.brokenTitle")} body={t("mail.brokenBody")}>
      <button onClick={() => router.push("/")} className="tap min-h-12 rounded-xl bg-ink px-6 font-semibold text-paper">{t("mail.start")}</button>
      </StateCard>
    </div>
  );

  const ticket = mailPassJob(mail);
  const kept = state.inbox.some((m) => m.id === mailId(mail));
  // someone who has never flown: the shortest hop from where they are, ready to go in one tap
  const from = guessDeparture(timeZone), pace = paceOf(state.settings.speedMode);
  const hop = state.plan ? undefined : suggestNext(from, new Set([from]), 99)[0];
  const hopMin = hop ? pathMinutes([from, hop.cityId], pace) : 0;
  const flyNow = () => {
    if (!hop) return;
    buzz([15, 40, 20]);
    dispatch({ type: "keep-mail", mail, now: Date.now() });
    dispatch({ type: "reply-to", name: mail.name });
    dispatch({ type: "choose-departure", departureId: from });
    dispatch({ type: "set-destination", cityId: hop.cityId });
    startSession(dispatch, state.settings, { minutes: Math.max(hopMin, state.settings.defaultMinutes), activity: state.settings.activity });
    router.push("/focus");
  };
  const reply = () => {
    buzz(20);
    dispatch({ type: "keep-mail", mail, now: Date.now() });
    dispatch({ type: "reply-to", name: mail.name });
    router.push(state.plan ? "/focus" : "/");
  };
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5 pb-6 pt-2 sm:pt-6">
      <h1 className="text-center text-2xl font-bold leading-snug sm:text-3xl">{mail.name ? t("mail.arrivedFrom", { name: mail.name, city }) : t("mail.arrivedAnon", { city })}</h1>
      <button type="button" data-flip="" data-tilt="" data-cursor={t("ui.cursorFlip")} aria-label={flipped ? t("postcard.showFront") : t("postcard.showBack")} onClick={() => { buzz(8); setFlipped((f) => !f); }} className="rise block w-full rounded-lg text-left">
        <FlipCard card={mail} flipped={flipped}><Handwriting message={mail.message || t("postcard.backGreeting", { city })} name={mail.name} to={mail.to} /></FlipCard>
      </button>
      {ticket && <div data-received-pass=""><ArtImage job={ticket} alt={t("mail.passAlt")} className="drop-shadow-md" /></div>}
      <div className="text-center text-sm text-ink-soft">
        <p>{t("mail.flipHint")}</p>
        <p className="mt-1">{mail.name && ticket ? t("to.earned", { name: mail.name, minutes: Math.max(1, Math.round(ticket.input.minutesFlown)) }) : t("mail.earned", { minutes: mail.focusMinutes, city })}</p>
      </div>
      <div className="flex flex-col gap-2">
        <button type="button" data-reply="" data-magnetic="" onClick={hop ? flyNow : reply} className="tap cta flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-lg font-bold text-paper"><SendIcon />{hop ? t("to.flyReply", { minutes: hopMin }) : t("mail.reply")}</button>
        <p className="text-center text-xs text-ink-soft">{hop ? t("to.flyReplyHint", { city: name(getCity(hop.cityId).name) }) : t("mail.replyHint")}</p>
        {hop && <button type="button" data-reply-choose="" onClick={reply} className="tap min-h-11 text-sm font-semibold text-ink-soft underline underline-offset-4">{t("to.chooseCity")}</button>}
        <button type="button" data-keep="" disabled={kept} onClick={() => { buzz(10); dispatch({ type: "keep-mail", mail, now: Date.now() }); toast(t("mail.kept"), { action: { label: t("common.undo"), run: () => dispatch({ type: "drop-mail", id: mailId(mail) }) } }); }}
          className="tap mt-2 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-ink px-4 font-semibold disabled:border-line disabled:text-ink-soft"><SwapIcon done={kept} off={<BoxIcon />} on={<CheckIcon />} />{kept ? t("mail.kept") : t("mail.keep")}</button>
      </div>
    </div>
  );
}
