import type { Metadata } from "next";
import { JoinFlight } from "@/components/JoinFlight";
import { CITIES } from "@/data";
import { cardPreview } from "../../../card/preview";

/** The same invitation with its chat preview in the sender's language. */
const LANGS = ["en", "ja"] as const;
export const dynamicParams = false;
export const generateStaticParams = () => CITIES.flatMap((c) => LANGS.map((lang) => ({ city: c.id, lang })));

type Props = { params: Promise<{ city: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> { const { city, lang } = await params; return cardPreview(city, lang === "ja" ? "ja" : "en", "fly"); }

export default async function FlyPage({ params }: Props) {
  return <JoinFlight cityId={(await params).city} />;
}
