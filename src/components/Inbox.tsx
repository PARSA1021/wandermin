"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getCity } from "@/data";
import type { ReceivedMail } from "@/features/mail/mail";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { BottomSheet } from "./BottomSheet";
import { FlipCard, Handwriting, mailJob, mailPassJob } from "./MailCard";
import { StateCard } from "./PixelArt";
import { Stagger } from "./Stagger";
import { afterLayersClosed } from "./backStack";
import { buzz } from "./session";
import { toast } from "./toast";

/** Postcards other people sent. Not shown at all until there is one. */
export function Inbox({ showEmpty = false }: { showEmpty?: boolean }) {
  const { state, dispatch } = useApp();
  const { t, name } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState<ReceivedMail | null>(null);
  const [flipped, setFlipped] = useState(true);
  if (!state.inbox.length && !open && !showEmpty) return null;
  const city = (m: ReceivedMail) => name(getCity(m.cityId).name);
  return (
    <section aria-labelledby="inbox-title">
      <h2 id="inbox-title" className="mb-3 text-lg font-bold">{t("mail.inbox")} <span className="font-normal text-ink-soft tabular">{state.inbox.length}</span></h2>
      {!state.inbox.length && <StateCard art="mailbox" title={t("ui.emptyInboxTitle")} body={t("ui.emptyInboxBody")} />}
      <Stagger className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
        {state.inbox.map((m) => (
          <li key={m.id} className="w-[62%] shrink-0 snap-start sm:w-auto">
            <button type="button" onClick={() => { buzz(8); setFlipped(true); setOpen(m); }} data-cursor={t("ui.cursorOpen")} className="tap block w-full text-left">
              <ArtImage className="rounded-lg shadow" job={mailJob(m)} alt={city(m)} />
              <span className="mt-2 block truncate text-sm font-semibold">{m.name || t("mail.fromSomeone")} · {city(m)}</span>
              <span className="block truncate text-xs text-ink-soft">{m.message}</span>
            </button>
          </li>
        ))}
      </Stagger>
      <BottomSheet open={!!open} onClose={() => setOpen(null)} labelledBy="inbox-card-title" wide>
        {open && (
          <div className="flex flex-col gap-4 px-5 pb-6 pt-2 sm:p-7">
            <h2 id="inbox-card-title" className="text-xl font-bold">{open.name ? t("mail.arrivedFrom", { name: open.name, city: city(open) }) : t("mail.arrivedAnon", { city: city(open) })}</h2>
            <button type="button" data-cursor={t("ui.cursorFlip")} aria-label={flipped ? t("postcard.showFront") : t("postcard.showBack")} onClick={() => setFlipped((f) => !f)} className="block w-full rounded-lg text-left">
              <FlipCard card={open} flipped={flipped}><Handwriting message={open.message || t("postcard.backGreeting", { city: city(open) })} name={open.name} to={open.to} /></FlipCard>
            </button>
            {mailPassJob(open) && <ArtImage job={mailPassJob(open)!} alt={t("mail.passAlt")} />}
            {!state.active && <button type="button" data-inbox-reply="" onClick={() => { buzz(15); dispatch({ type: "reply-to", name: open.name }); setOpen(null); setTimeout(() => afterLayersClosed(() => router.push("/focus")), 0); }} className="tap cta min-h-12 rounded-xl bg-accent px-5 font-semibold text-paper">{open.name ? t("to.replyTo", { name: open.name }) : t("mail.reply")}</button>}
            <button type="button" onClick={() => setOpen(null)} className="tap min-h-12 rounded-xl border border-ink px-5 font-semibold">{t("common.close")}</button>
            <button type="button" onClick={() => { const gone = open; dispatch({ type: "drop-mail", id: gone.id }); setOpen(null); toast(t("ui.removed"), { action: { label: t("common.undo"), run: () => dispatch({ type: "keep-mail", mail: gone, now: gone.receivedAt }) } }); }} className="tap min-h-11 text-sm font-semibold text-ink-soft underline underline-offset-4">{t("mail.remove")}</button>
          </div>
        )}
      </BottomSheet>
    </section>
  );
}
