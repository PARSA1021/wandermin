"use client";
import { useEffect, useState } from "react";
import { isPaused, remainingMs } from "@/features/focus/timer";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { Onboarding } from "@/components/Onboarding";
import { ActiveFlight } from "@/components/ActiveFlight";
import { HomeScreen } from "@/components/HomeScreen";
import { GateCard } from "@/components/Together";
import { secondPhase, useNow } from "@/components/hooks";

export default function FocusPage() {
  const { state, dispatch } = useApp();
  const { t } = useI18n();
  const active = state.active;
  const now = useNow(1000, !!active && !isPaused(active), secondPhase(active));
  const [justFinished, setJustFinished] = useState(false);

  const activeId = active?.id;
  useEffect(() => { if (activeId && window.scrollY > 0) window.scrollTo({ top: 0 }); }, [activeId]);

  useEffect(() => {
    if (active && !isPaused(active) && remainingMs(active, now) <= 0) {
      dispatch({ type: "reconcile", now: Date.now() });
      if (active.kind === "focus") setJustFinished(true);
    }
  }, [active, now, dispatch]);

  if (!state.plan && !state.gate) return <Onboarding />;

  return (
    <>
      {(active || state.gate) && <h1 className="sr-only">{t("nav.focus")}</h1>}
      {!active && state.gate ? <GateCard gate={state.gate} /> : active ? (
        <ActiveFlight active={active} now={now} onJustFinished={() => setJustFinished(true)} />
      ) : (
        <HomeScreen justFinished={justFinished} onClearFinished={() => setJustFinished(false)} />
      )}
    </>
  );
}
