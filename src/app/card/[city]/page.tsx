import type { Metadata } from "next";
import { ReceivedCard } from "@/components/ReceivedCard";
import { CITIES, getCity } from "@/data";

export const dynamicParams = false;
export const generateStaticParams = () => CITIES.map((c) => ({ city: c.id }));

type Props = { params: Promise<{ city: string }> };

/** The link preview in chat apps: the city's postcard. What was written on it is never part of this page. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const city = getCity((await params).city);
  const title = `${city.name.ko}에서 엽서가 도착했어요`;
  const description = `A postcard for you from ${city.name.en}. 눌러서 뒤집어 보세요.`;
  const images = [{ url: `/og/cards/${city.id}.png`, width: 1200, height: 630, alt: `${city.name.en} postcard` }];
  return {
    title, description, robots: { index: false },
    openGraph: { type: "website", siteName: "POSTMIN", title, description, url: `/card/${city.id}`, images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

export default async function CardPage({ params }: Props) {
  return <ReceivedCard cityId={(await params).city} />;
}
