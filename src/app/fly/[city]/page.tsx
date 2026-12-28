import type { Metadata } from "next";
import { JoinFlight } from "@/components/JoinFlight";
import { CITIES } from "@/data";
import { cardPreview } from "../../card/preview";

export const dynamicParams = false;
export const generateStaticParams = () => CITIES.map((c) => ({ city: c.id }));

type Props = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> { return cardPreview((await params).city, "ko", "fly"); }

export default async function FlyPage({ params }: Props) {
  return <JoinFlight cityId={(await params).city} />;
}
