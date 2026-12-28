import type { Metadata, Viewport } from "next";
import "./pretendard.css";
import "./globals.css";
import { ClientRoot } from "@/components/ClientRoot";
import { CITIES } from "@/data";
import { splashStartupImages } from "@/config/splash";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wandermin.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "AIRMIND — 집중하면 써지는 엽서", template: "%s · AIRMIND" },
  applicationName: "AIRMIND",
  keywords: ["집중 타이머", "뽀모도로", "공부 타이머", "focus timer", "pomodoro", "study timer", "travel", "postcards", "엽서", "AIRMIND"],
  description: `25분 집중하면 먼 도시에서 엽서 한 장. 실제 도시 ${CITIES.length}곳의 픽셀 엽서에 오늘 끝낸 일을 적고, 링크로 보낼 수 있는 집중 타이머예요. — Focus, land in a real city, and write its pixel-art postcard.`,
  openGraph: {
    type: "website",
    url: "/",
    siteName: "AIRMIND",
    title: "AIRMIND — 집중하면 써지는 엽서",
    description: `25분 집중하면, 먼 도시에서 엽서 한 장. ${CITIES.length}개 도시의 픽셀 엽서를 모으고 보내요. 가입 없이 바로 시작해요.`,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "AIRMIND: 집중하면 써지는 엽서 — 리우와 도쿄 엽서, 서울→도쿄 탑승권" }],
    locale: "ko_KR",
    alternateLocale: ["en_US", "ja_JP"],
  },
  twitter: {
    card: "summary_large_image",
    title: "AIRMIND — Focus, and a postcard writes itself",
    description: `Turn every focused session into a real-world flight and collect pixel-art postcards from ${CITIES.length} cities.`,
    images: ["/og.png"],
  },
  appleWebApp: { capable: true, title: "AIRMIND", statusBarStyle: "default", startupImage: splashStartupImages() },
  formatDetection: { telephone: false },
};

const THEME_BOOT = `try{var s=JSON.parse(localStorage.getItem("wandermin.v1")||"{}").settings||{};var t=s.theme||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}`;

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#e4edf5" }, { media: "(prefers-color-scheme: dark)", color: "#171b2b" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* apply the saved theme before first paint, so dark mode never flashes light */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <ClientRoot>{children}</ClientRoot>
      </body>
    </html>
  );
}
