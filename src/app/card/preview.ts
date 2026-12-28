import type { Metadata } from "next";
import { getCity } from "@/data";
import type { Locale } from "@/i18n";

const WORDS: Record<Locale, (city: string) => [title: string, description: string]> = {
  ko: (c) => [`${c}에서 엽서가 도착했어요`, "집중한 시간으로 쓴 엽서예요. 눌러서 뒤집어 보세요."],
  en: (c) => [`A postcard from ${c}`, "Written with focused time. Open it and turn it over."],
  ja: (c) => [`${c}からはがきが届きました`, "集中した時間で書いたはがきです。開いて裏返してみてください。"],
};

/** The link preview in chat apps: the city's postcard. What was written on it is never part of this page. */
export function cardPreview(cityId: string, lang: Locale): Metadata {
  const city = getCity(cityId);
  const [title, description] = WORDS[lang](city.name[lang] ?? city.name.en);
  const images = [{ url: `/og/cards/${city.id}.png`, width: 1200, height: 630, alt: title }];
  return {
    title, description, robots: { index: false },
    openGraph: { type: "website", siteName: "AIRMIND", title, description, url: `/card/${city.id}${lang === "ko" ? "" : `/${lang}`}`, images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}
