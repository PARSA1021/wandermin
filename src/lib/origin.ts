"use client";
import { isCapacitorNative } from "@/lib/nativeBridge";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://wandermin.vercel.app").replace(/\/$/, "");
/** Where links point: this site, or the public one from inside the native app. */
export const siteOrigin = () => (isCapacitorNative() ? SITE : window.location.origin);
