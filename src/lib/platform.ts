"use client";
import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";

type NativeWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean };
  ReactNativeWebView?: unknown;
};

/**
 * True when the app is packaged inside a native App Store / Play Store container
 * (Capacitor / TWA / WebView wrapper), where web install prompts and browser update
 * toasts must be hidden.
 */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  if (Capacitor.isNativePlatform()) return true;
  const w = window as NativeWindow;
  if (w.Capacitor?.isNativePlatform?.()) return true;
  if (w.ReactNativeWebView !== undefined) return true;
  if (typeof document !== "undefined" && document.referrer.startsWith("android-app://")) return true;
  return false;
}

/** True on devices whose primary pointer is coarse/touch (phones/tablets). */
export function useIsTouchDevice(): boolean {
  const [touch, setTouch] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const sync = () => setTouch(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return touch;
}

