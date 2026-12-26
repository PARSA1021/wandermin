"use client";
/**
 * Sending a postcard straight into a KakaoTalk chat. No sign-in: Kakao only shows the sender's own chat list.
 * Everything here is off until NEXT_PUBLIC_KAKAO_JS_KEY is set (a public browser key, limited to the domains
 * registered with Kakao). Kakao's script is fetched only on the screen where a card is sent, never elsewhere.
 */
import { isCapacitorNative } from "@/lib/nativeBridge";

const KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY?.trim() ?? "";
const SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js";

interface KakaoSdk {
  init(key: string): void;
  isInitialized(): boolean;
  Share: { sendDefault(template: Record<string, unknown>): void };
}
const sdk = () => (window as Window & { Kakao?: KakaoSdk }).Kakao;

/** The app's own web view has no registered domain, so the button stays on the website. */
export const kakaoEnabled = () => KEY !== "" && !isCapacitorNative();

let loading: Promise<void> | null = null;
/** Loaded ahead of the tap: phones only allow another app to open directly from a touch, not after a wait. */
export function loadKakao(): Promise<void> {
  if (!kakaoEnabled()) return Promise.reject(new Error("off"));
  loading ??= new Promise<void>((resolve, reject) => {
    const ready = () => { const k = sdk(); if (!k) return reject(new Error("no sdk")); if (!k.isInitialized()) k.init(KEY); resolve(); };
    if (sdk()) return ready();
    const s = document.createElement("script");
    s.src = SDK; s.async = true; s.crossOrigin = "anonymous";
    s.onload = () => { try { ready(); } catch (e) { reject(e as Error); } };
    s.onerror = () => { s.remove(); reject(new Error("load")); };
    document.head.appendChild(s);
  });
  loading.catch(() => { loading = null; }); // let a later try start afresh
  return loading;
}

/** The chat card: the city's picture and a button. What was written stays inside the link, not in the card. */
export function sendToKakao(o: { url: string; imageUrl: string; title: string; description: string; button: string }) {
  const k = sdk();
  if (!k?.isInitialized()) throw new Error("not ready");
  const link = { mobileWebUrl: o.url, webUrl: o.url };
  k.Share.sendDefault({
    objectType: "feed",
    content: { title: o.title, description: o.description, imageUrl: o.imageUrl, imageWidth: 1200, imageHeight: 630, link },
    buttons: [{ title: o.button, link }],
  });
}
