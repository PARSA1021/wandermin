import type { Metadata } from "next";
import { WhyPage } from "@/components/WhyPage";

export const metadata: Metadata = {
  title: "왜 AIRMIND인가요?",
  description: "집중한 시간이 도시의 엽서로 남는 타이머. 지금 출발하면 어떤 엽서를 받게 될지 직접 골라 보세요.",
};

export default function Page() {
  return <WhyPage />;
}
