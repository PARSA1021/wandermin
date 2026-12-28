"use client";
import { useState } from "react";
import { weekRange, weekRecap } from "@/features/habit/recap";
import { backupDue } from "@/store/state";
import { useApp } from "@/store/AppProvider";
import { BackupReminder } from "./BackupReminder";
import { InstallCard } from "./InstallCard";
import { NoticeAsk } from "./NoticeAsk";
import { RecapCard, RecapSheet } from "./WeekRecap";

/** Home asks for one thing at a time: keeping records safe first, then last week's recap, landing alerts, installing. */
export function HomePrompts({ now }: { now: number }) {
  const { state, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const week = weekRange(now, 1);
  const fresh = state.settings.recapSeen !== week.key && weekRecap(state.ledger, [], week.from, week.to).flights > 0;
  return (
    <>
      {backupDue(state, now) ? <BackupReminder now={now} /> : fresh
        ? <RecapCard now={now} back={1} onOpen={() => { setOpen(true); dispatch({ type: "settings", patch: { recapSeen: week.key } }); }} />
        : <NoticeAsk><InstallCard dismissible /></NoticeAsk>}
      <RecapSheet open={open} back={1} now={now} onClose={() => setOpen(false)} />
    </>
  );
}
