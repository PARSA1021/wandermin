"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCity } from "@/data";
import { ceilMinutes, formatClock } from "@/features/focus/timer";
import { MIN_JOIN_MS, boardingFor, readFlight, type SharedFlight } from "@/features/together/together";
import { localClock } from "@/features/travel/localTime";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { StateCard } from "./PixelArt";
import { useNow } from "./hooks";
import { cabin } from "./cabin";
import { buzz } from "./session";

/** What a friend sees after opening an invitation: when it leaves, and one button to be on it. */
export function JoinFlight({ cityId }: { cityId: string }) {
  const { state, dispatch, timeZone } = useApp();
  const { t, name } = useI18n();
  const router = useRouter();
  const [flight, setFlight] = useState<SharedFlight | null | undefined>(undefined);
  const now = useNow(1000);
  useEffect(() => {
    const read = () => setFlight(readFlight(cityId, window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [cityId]);

  // the link opened again by someone who is already waiting for it
  const waiting = !!flight && state.gate?.departAt === flight.departAt && state.gate.cityId === cityId;
  useEffect(() => { if (waiting) router.replace("/focus"); }, [waiting, router]);

  if (flight === undefined || waiting) return <div className="skeleton mx-auto mt-16 aspect-[240/164] w-full max-w-lg" aria-busy="true" />;
  const card = (art: "torn" | "mailbox", title: string, body: string, button: string, to: string) => (
    <div className="mx-auto max-w-md pt-10 text-center"><StateCard bare heading="h1" art={art} title={title} body={body}>
      <button onClick={() => router.push(to)} className="tap min-h-12 rounded-xl bg-ink px-6 font-semibold text-paper">{button}</button>
    </StateCard></div>
  );
  if (!flight) return card("torn", t("fly.brokenTitle"), t("fly.brokenBody"), t("mail.start"), "/");
  if (flight.landAt - now < MIN_JOIN_MS) return card("mailbox", t("fly.landedTitle"), t("fly.landedBody"), t("fly.start"), state.plan ? "/focus" : "/");

  const city = name(getCity(cityId).name), late = now >= flight.departAt, busy = state.active?.kind === "focus";
  const plan = boardingFor(state, flight, now);
  const join = () => {
    buzz([15, 40, 20]);
    if (state.settings.cabinSound) cabin.start(state.settings.cabinVolume, state.settings.cabinMode);
    dispatch({ type: "gate", gate: { ...flight, host: false } }); // goes to the gate, or straight aboard when it has already left
  };
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5 pb-6 pt-2 sm:pt-6">
      <h1 className="text-center text-2xl font-bold leading-snug break-keep sm:text-3xl">{flight.name ? t("fly.invited", { name: flight.name, city }) : t("fly.invitedAnon", { city })}</h1>
      <img src={`/og/cards/${cityId}.png`} alt="" width={1200} height={630} className="rise w-full rounded-2xl border border-line" />
      <div className="grid auto-cols-fr grid-flow-col rounded-2xl border border-line bg-card py-3 text-center tabular" data-times="">
        {[...(late ? [] : [[t("fly.untilBoarding"), formatClock(flight.departAt - now)]]), [t("fly.departs"), localClock(flight.departAt, timeZone)], [t("fly.lands"), localClock(flight.landAt, timeZone)]].map(([k, v]) => <div key={k}><p className="text-xs text-ink-soft">{k}</p><p className="text-lg font-bold">{v}</p></div>)}
      </div>
      <div className="flex flex-col gap-1 text-center text-sm">
        {late && <p className="font-semibold">{t("fly.inAir")}</p>}
        <p data-route={plan.same ? "same" : "own"}>{plan.same ? t("fly.same", { city }) : t("fly.own")}</p>
        <p className="text-ink-soft">{t("fly.how")}</p>
      </div>
      {busy ? (
        <><p className="text-center text-sm font-semibold">{t("fly.busy")}</p><button type="button" onClick={() => router.push("/focus")} className="tap min-h-12 rounded-2xl border border-ink px-4 font-semibold">{t("fly.toFlight")}</button></>
      ) : (
        <button type="button" data-join="" data-magnetic="" onClick={join} className="tap cta min-h-14 rounded-2xl bg-accent px-4 text-lg font-bold text-paper">{late ? t("fly.joinLate", { minutes: ceilMinutes(plan.ms) }) : t("fly.join")}</button>
      )}
    </div>
  );
}
