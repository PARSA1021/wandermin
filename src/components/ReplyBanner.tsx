"use client";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";

/** Reminds someone who opened a postcard that this flight is for the reply. */
export function ReplyBanner() {
  const { state, dispatch } = useApp();
  const { t } = useI18n();
  if (!state.replyTo) return null;
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-accent/40 bg-accent/10 py-1.5 pl-4 pr-1.5 text-sm" data-reply-banner="">
      <p className="min-w-0 flex-1 font-semibold">{state.replyTo.name ? t(state.replyTo.write ? "to.banner" : "mail.replyBanner", { name: state.replyTo.name }) : t("mail.replyBannerAnon")}</p>
      <button type="button" aria-label={t(state.replyTo.write ? "to.cancel" : "mail.replyCancel")} onClick={() => dispatch({ type: "reply-to", name: null })} className="tap grid h-11 w-11 shrink-0 place-items-center rounded-xl text-lg text-ink-soft">×</button>
    </div>
  );
}
