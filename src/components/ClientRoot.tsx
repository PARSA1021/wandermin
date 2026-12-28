"use client";
import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AppProvider } from "@/store/AppProvider";
import { I18nProvider } from "@/i18n/react";
import { attachNativeAppListeners, isCapacitorNative } from "@/lib/nativeBridge";
import { Shell } from "./Shell";
import { ArrivalSheet } from "./ArrivalSheet";
import { FlightCompanion } from "./FlightCompanion";
import { GateKeeper } from "./Together";
import { MiniTimer } from "./MiniTimer";
import { PaperPlanes } from "./PaperPlanes";
import { PointerEffects } from "./PointerEffects";
import { StatusStack } from "./StatusStack";
import { AppBadge, UpdateToast } from "./AppSignals";

export function ClientRoot({ children }: { children: ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    if (isCapacitorNative()) {
      return attachNativeAppListeners(
        () => document.dispatchEvent(new Event("visibilitychange")),
        (route) => router.push(route),
      );
    }
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(process.env.NEXT_PUBLIC_BUILD_ID ?? "dev")}`, { scope: "/" }).catch(() => { /* app works without it, just not offline */ });
  }, [router]);
  return (
    <AppProvider>
      <I18nProvider>
        <StatusStack />
        <PointerEffects />
        <PaperPlanes />
        <UpdateToast />
        <AppBadge />
        <Shell>{children}</Shell>
        <ArrivalSheet />
        <FlightCompanion />
        <MiniTimer />
        <GateKeeper />
      </I18nProvider>
    </AppProvider>
  );
}
