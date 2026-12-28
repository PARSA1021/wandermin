"use client";
/** Flying with a friend: choosing a time, waiting at the gate, and calling someone aboard mid-flight. */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { getCity } from "@/data";
import { ceilMinutes, expectedEndAt, formatClock, type ActiveSession } from "@/features/focus/timer";
import { MAIL_NAME_MAX } from "@/features/mail/mail";
import { MIN_JOIN_MS, WAIT_MINUTES, flightPath, sharedLeg, type Gate, type SharedFlight } from "@/features/together/together";
import { localClock } from "@/features/travel/localTime";
import { siteOrigin } from "@/lib/origin";
import { flightLeftMs } from "@/store/state";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { BottomSheet } from "./BottomSheet";
import { useNow } from "./hooks";
import { PixelText } from "./PixelText";
import { buzz, newId } from "./session";
import { shareLink } from "./share";
import { toast } from "./toast";

/** Worth calling someone for: they still get a few minutes after opening the link. */
export const INVITE_MIN_MS = 5 * 60_000;

function useInvite() {
  const { timeZone } = useApp();
  const { t, name, locale } = useI18n();
  return async (f: SharedFlight, inAir: boolean) => {
    const words = [t("fly.shareText", { city: name(getCity(f.cityId).name) }), inAir ? t("fly.shareNow", { lands: localClock(f.landAt, timeZone) })
      : t("fly.shareMore", { departs: localClock(f.departAt, timeZone), minutes: ceilMinutes(f.landAt - f.departAt) })].join("\n");
    const done = await shareLink(words, siteOrigin() + flightPath(f, locale));
    if (done === "copied") toast(t("fly.copied"));
    if (done === "failed") toast(t("fly.copyFail"), { tone: "error" });
    return done;
  };
}

/** Under the start button: agree on a time, send the link, wait at the gate. */
export function TogetherButton({ lands, ms, note, onWaiting }: { lands: boolean; ms: number; note: string; onWaiting: () => void }) {
  const { state, dispatch, timeZone } = useApp();
  const { t, name } = useI18n();
  const id = useId();
  const invite = useInvite();
  const [open, setOpen] = useState(false);
  const [wait, setWait] = useState<number>(WAIT_MINUTES[1]);
  const [me, setMe] = useState(state.settings.penName);
  const now = useNow(10_000, open);
  const leg = sharedLeg(state, lands);
  if (!leg || ms < INVITE_MIN_MS) return null;
  const at = (from: number) => Math.ceil((from + wait * 60_000) / 1000) * 1000;
  const send = async () => {
    buzz([12, 40, 20]);
    const departAt = at(Date.now()), flight = { ...leg, departAt, landAt: departAt + ms, name: me.trim() };
    const done = await invite(flight, false);
    if (done === "closed" || done === "failed") return;
    dispatch({ type: "settings", patch: { penName: me.trim() } });
    dispatch({ type: "gate", gate: { ...flight, host: true, ...(note.trim() ? { note: note.trim() } : {}) } });
    setOpen(false);
    onWaiting();
  };
  return (
    <>
      <button type="button" data-together-open="" onClick={() => { buzz(8); setOpen(true); }} className="tap -mt-2 min-h-12 w-full rounded-2xl border border-ink bg-paper px-4 font-semibold">{t("fly.button")}</button>
      <BottomSheet open={open} onClose={() => setOpen(false)} labelledBy={`${id}-t`}>
        <div className="flex flex-col gap-4 px-5 pb-6 pt-2 sm:p-7">
          <div>
            <h2 id={`${id}-t`} className="text-xl font-bold">{t("fly.title")}</h2>
            <p className="mt-1 text-sm text-ink-soft">{t("fly.body")}</p>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-bold">{t("fly.leaves")}</legend>
            <div className="grid grid-cols-3 gap-2">
              {WAIT_MINUTES.map((m) => <button key={m} type="button" data-wait={m} aria-pressed={wait === m} onClick={() => { buzz(6); setWait(m); }} className={`tap min-h-12 rounded-xl border px-2 text-sm font-semibold tabular ${wait === m ? "border-ink bg-ink text-paper" : "border-line bg-card"}`}>{t("fly.wait", { minutes: m })}</button>)}
            </div>
          </fieldset>
          <p className="rounded-xl bg-paper-deep/60 px-4 py-3 text-sm font-semibold tabular">{t("fly.summary", { city: name(getCity(leg.cityId).name), departs: localClock(at(now), timeZone), lands: localClock(at(now) + ms, timeZone) })}</p>
          <div>
            <label htmlFor={`${id}-n`} className="text-sm font-bold">{t("fly.name")}</label>
            <input id={`${id}-n`} value={me} maxLength={MAIL_NAME_MAX} placeholder={t("mail.namePlaceholder")} autoComplete="nickname" onChange={(e) => setMe(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-line bg-paper px-4" />
          </div>
          <button type="button" data-together-send="" onClick={() => void send()} className="tap cta min-h-14 rounded-2xl bg-accent px-4 text-lg font-bold text-paper">{t("fly.send")}</button>
        </div>
      </BottomSheet>
    </>
  );
}

/** In the air: share this very flight, so a friend can board now and land with it. */
export function InviteButton({ active }: { active: ActiveSession }) {
  const { state } = useApp();
  const { t } = useI18n();
  const invite = useInvite();
  const left = flightLeftMs({ ...state, active: null });
  const leg = sharedLeg(state, left !== undefined && left <= active.plannedMs + 1000);
  if (!leg) return null;
  return (
    <button type="button" data-invite="" className="tap min-h-11 rounded-xl border border-line bg-card px-3 text-sm font-semibold"
      onClick={() => { buzz(12); const now = Date.now(), landAt = Math.round(expectedEndAt(active, now) / 1000) * 1000; void invite({ ...leg, departAt: landAt - Math.ceil(active.plannedMs / 1000) * 1000, landAt, name: state.settings.penName }, true); }}>{t("fly.invite")}</button>
  );
}

/** The focus screen while a shared flight has not left yet. */
export function GateCard({ gate }: { gate: Gate }) {
  const { dispatch, timeZone } = useApp();
  const { t, name } = useI18n();
  const invite = useInvite();
  const now = useNow(1000, true, gate.departAt % 1000);
  const city = name(getCity(gate.cityId).name), left = Math.max(0, gate.departAt - now);
  return (
    <section data-gate="" className="mx-auto flex max-w-md flex-col items-center gap-4 pt-2 text-center sm:pt-6">
      <img src={`/og/cards/${gate.cityId}.png`} alt="" width={1200} height={630} className="w-full rounded-2xl border border-line" />
      <p className="text-sm font-semibold tabular text-ink-soft">{t("fly.summary", { city, departs: localClock(gate.departAt, timeZone), lands: localClock(gate.landAt, timeZone) })}</p>
      <p className="text-sm font-bold">{t("fly.untilBoarding")}</p>
      <p role="timer" aria-live="off" className="-mt-2 text-6xl font-bold"><PixelText text={formatClock(left)} height="0.86em" /><span className="sr-only">{formatClock(left)}</span></p>
      <p className="text-sm">{t("fly.gateNote")}</p>
      {gate.host && <p className="text-xs text-ink-soft">{t("fly.unknown")}</p>}
      {gate.host && <button type="button" data-gate-again="" onClick={() => { buzz(12); void invite(gate, false); }} className="tap min-h-12 w-full rounded-2xl border border-ink px-4 font-semibold">{t("fly.again")}</button>}
      <button type="button" data-gate-leave="" onClick={() => { dispatch({ type: "leave-gate" }); toast(t("fly.leave"), { action: { label: t("common.undo"), run: () => dispatch({ type: "gate", gate }) } }); }} className="tap min-h-11 px-3 text-sm font-semibold text-ink-soft underline underline-offset-4">{t("fly.leave")}</button>
    </section>
  );
}

/** Home: a reminder that a shared flight is about to leave. */
export function GateBanner() {
  const { state } = useApp();
  const { t, name } = useI18n();
  const now = useNow(1000, !!state.gate, (state.gate?.departAt ?? 0) % 1000);
  if (!state.gate) return null;
  return (
    <Link href="/focus" data-gate-banner="" className="tap flex min-h-12 items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 text-sm font-semibold">
      <span className="min-w-0 flex-1">{t("fly.banner", { city: name(getCity(state.gate.cityId).name) })}</span>
      <span className="tabular">{formatClock(Math.max(0, state.gate.departAt - now))}</span>
    </Link>
  );
}

/** Takes off on time from any screen; opened late, it still boards while there is time left to share. */
export function GateKeeper() {
  const { state, dispatch } = useApp();
  const { t } = useI18n();
  const router = useRouter(), pathname = usePathname();
  const gate = state.gate;
  useEffect(() => {
    if (!gate) return;
    let id = 0;
    const check = () => {
      window.clearTimeout(id);
      const now = Date.now();
      if (now < gate.departAt) { id = window.setTimeout(check, Math.min(gate.departAt - now + 20, 60_000)); return; }
      if (gate.landAt - now < MIN_JOIN_MS) { dispatch({ type: "leave-gate" }); toast(t("fly.missed")); return; }
      dispatch({ type: "board", id: newId(), now });
      if (pathname !== "/focus") router.push("/focus");
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => { window.clearTimeout(id); document.removeEventListener("visibilitychange", check); };
  }, [gate, dispatch, router, pathname, t]);
  return null;
}
