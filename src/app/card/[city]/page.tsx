import type { Metadata } from "next";
import { ReceivedCard } from "@/components/ReceivedCard";
import { CITIES } from "@/data";
import { cardPreview } from "../preview";

export const dynamicParams = false;
export const generateStaticParams = () => CITIES.map((c) => ({ city: c.id }));

type Props = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> { return cardPreview((await params).city, "ko"); }

export default async function CardPage({ params }: Props) {
  return <ReceivedCard cityId={(await params).city} />;
}
