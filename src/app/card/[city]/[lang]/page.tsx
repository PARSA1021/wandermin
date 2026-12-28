import type { Metadata } from "next";
import { ReceivedCard } from "@/components/ReceivedCard";
import { CITIES } from "@/data";
import { cardPreview } from "../../preview";

/** The same card with its chat preview in the sender's language. */
const LANGS = ["en", "ja"] as const;
export const dynamicParams = false;
export const generateStaticParams = () => CITIES.flatMap((c) => LANGS.map((lang) => ({ city: c.id, lang })));

type Props = { params: Promise<{ city: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> { const { city, lang } = await params; return cardPreview(city, lang === "ja" ? "ja" : "en"); }

export default async function CardPage({ params }: Props) {
  return <ReceivedCard cityId={(await params).city} />;
}
