"use client";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { LocalNotifications } from "@capacitor/local-notifications";

export const FLIGHT_ALARM_ID = 1001;

export const isCapacitorNative = () =>
  typeof window !== "undefined" && Capacitor.isNativePlatform();

/** Trigger native Taptic/haptic pulse on iOS & Android Capacitor shells. */
export async function nativeHaptic(heavy = false): Promise<boolean> {
  if (!isCapacitorNative()) return false;
  try {
    await Haptics.impact({ style: heavy ? ImpactStyle.Medium : ImpactStyle.Light });
    return true;
  } catch {
    return false;
  }
}

/** Check and request OS notification permission through Capacitor LocalNotifications. */
export async function requestNativeNotifyPermission(): Promise<boolean> {
  if (!isCapacitorNative()) return false;
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current.display === "granted") return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === "granted";
  } catch {
    return false;
  }
}

/** Schedule an OS-level alarm at the exact landing timestamp (works even when screen is off or killed). */
export async function scheduleNativeFlightAlarm(opts: {
  atMs: number;
  title: string;
  body: string;
  id?: number;
}): Promise<void> {
  if (!isCapacitorNative()) return;
  const id = opts.id ?? FLIGHT_ALARM_ID;
  const at = new Date(Math.max(Date.now() + 1000, opts.atMs));
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: opts.title,
          body: opts.body,
          schedule: { at, allowWhileIdle: true },
          extra: { route: "/focus" },
        },
      ],
    });
  } catch { /* permission denied or unsupported */ }
}

/** Cancel any pending native landing notification (on pause, early finish, or cancel). */
export async function cancelNativeFlightAlarm(id = FLIGHT_ALARM_ID): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
  } catch { /* ignore */ }
}

/** Wire native Android back navigation, app foreground resume, and notification tap routing. */
export function attachNativeAppListeners(onForeground: () => void, onRoute: (path: string) => void): () => void {
  if (!isCapacitorNative()) return () => {};
  const cleanups: (() => void)[] = [];
  let disposed = false;

  void App.addListener("appStateChange", ({ isActive }) => {
    if (isActive) onForeground();
  }).then((h) => {
    if (disposed) void h.remove();
    else cleanups.push(() => void h.remove());
  });

  void App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void App.minimizeApp();
  }).then((h) => {
    if (disposed) void h.remove();
    else cleanups.push(() => void h.remove());
  });

  void LocalNotifications.addListener("localNotificationActionPerformed", (ev) => {
    const route = (ev.notification.extra as { route?: string } | undefined)?.route;
    if (route) onRoute(route);
  }).then((h) => {
    if (disposed) void h.remove();
    else cleanups.push(() => void h.remove());
  });

  return () => {
    disposed = true;
    cleanups.forEach((fn) => fn());
  };
}

