"use client";
import Link from "next/link";
import { useI18n } from "@/i18n/react";

const COPY = {
  ko: {
    privacy: {
      title: "개인정보처리방침",
      updated: "시행일: 2026년 12월 20일",
      intro: "AIRMIND는 사용자의 집중 기록과 프라이버시를 가장 먼저 생각합니다.",
      sections: [
        { h: "1. 수집 및 저장되는 데이터", b: "AIRMIND는 현재 별도 회원 가입이나 서버 전송 없이 사용자의 브라우저 또는 기기 내부(localStorage)에만 비행 기록, 출발/목적지 설정, 활동 메모, 환경 설정을 저장합니다." },
        { h: "2. 기기 권한 사용", b: "알림(착륙 안내) 및 화면 켜두기, 기내 백색소음 재생 기능은 사용자가 직접 켠 경우에만 동작하며, 위치 정보(GPS)·카메라·마이크 권한은 요청하거나 수집하지 않습니다." },
        { h: "3. 데이터 보관 및 삭제", b: "사용자는 [설정 → 데이터 관리]에서 언제든 여행 기록 파일을 백업 파일(.json)로 내보내거나 기기 내 모든 기록을 영구 삭제할 수 있습니다. 엽서를 링크로 보내면 이름과 글은 링크 안(# 뒤)에만 담기며 서버로 전송되거나 저장되지 않습니다. 다만 링크를 가진 사람은 누구나 내용을 볼 수 있고, 한번 보낸 링크는 회수할 수 없습니다." },
        { h: "4. 외부 서비스 및 문의", b: "웹 폰트나 광고 추적기, 제3자 분석 SDK를 사용하지 않습니다. ‘카카오톡으로 보내기’가 제공되는 경우, 엽서 보내기 화면을 열 때 카카오의 공유 기능을 불러오며, 이 버튼으로 보내면 보내는 이름과 글이 담긴 엽서 링크가 카카오를 거쳐 전달됩니다. 문의 사항은 앱 스토어 지원 채널 또는 GitHub 저장소 이슈를 통해 접수할 수 있습니다." },
      ],
    },
    terms: {
      title: "이용약관",
      updated: "시행일: 2026년 12월 20일",
      intro: "AIRMIND 서비스 이용과 관련한 기본 안내사항입니다.",
      sections: [
        { h: "1. 서비스 내용", b: "AIRMIND는 집중 시간을 가상의 세계 도시 비행 여정으로 시각화해 주는 집중 타이머 서비스입니다." },
        { h: "2. 기록 보관 책임", b: "클라우드 계정 동기화 연동 전까지는 모든 데이터가 현재 사용 중인 기기에만 저장됩니다. 브라우저 캐시 삭제나 기기 초기화 전 백업 파일 저장을 권장합니다." },
        { h: "3. 지도 및 시각 자료 저작권", b: "세계 지도 해안선 데이터는 Natural Earth(퍼블릭 도메인)를 기반으로 하며, 엽서·탑승권·UI 아트워크의 권리는 AIRMIND 프로젝트에 귀속됩니다." },
        { h: "4. 면책 및 변경", b: "집중 세션과 시간 안내는 생산성 보조 도구로 제공되며, 항공 운항 정보와는 무관합니다. 약관과 기능은 서비스 개선에 따라 사전 안내 후 업데이트될 수 있습니다." },
      ],
    },
  },
  en: {
    privacy: {
      title: "Privacy Policy",
      updated: "Effective: December 20, 2026",
      intro: "AIRMIND is designed to respect your focus and privacy by default.",
      sections: [
        { h: "1. Data We Store", b: "AIRMIND operates without mandatory accounts or external tracking servers. Flight logs, routes, session notes, and preferences are stored locally on your device." },
        { h: "2. Device Permissions", b: "Landing notifications, keep-screen-awake, and cabin ambient audio run only when you enable them. AIRMIND never requests GPS location, camera, or microphone access." },
        { h: "3. Data Control & Deletion", b: "You can export your complete travel log as a backup file (.json) or permanently erase all stored records anytime under Settings → Data & storage. When you send a postcard as a link, your name and message exist only inside the link (after the #) and are never sent to or stored on our server. Anyone who has the link can read them, and a link cannot be recalled once sent." },
        { h: "4. Third-Party Trackers & Contact", b: "AIRMIND contains no ad networks or analytics trackers. Where ‘Send with KakaoTalk’ is offered, Kakao's sharing script is loaded when you open the send screen, and a card sent with that button (its link holds your name and message) is delivered through Kakao. Support inquiries can be sent via our store support link or repository issues." },
      ],
    },
    terms: {
      title: "Terms of Use",
      updated: "Effective: December 20, 2026",
      intro: "Basic terms governing the use of AIRMIND.",
      sections: [
        { h: "1. Purpose of Service", b: "AIRMIND is a focus timer that visualizes focused sessions as virtual flights between cities around the world." },
        { h: "2. Local Data Storage", b: "Until optional cloud sync is enabled, records remain on your current device. Save a backup file before clearing browser data or resetting your device." },
        { h: "3. Attribution & Content", b: "World map coastlines derive from Natural Earth (public domain). Generated postcards, boarding passes, and app visuals belong to the AIRMIND project." },
        { h: "4. Disclaimer", b: "Simulated flight distances and arrival times are for focus motivation only and do not represent real airline schedules." },
      ],
    },
  },
  ja: {
    privacy: {
      title: "プライバシーポリシー",
      updated: "施行日：2026年12月20日",
      intro: "AIRMINDはユーザーの集中記録とプライバシーを最優先に設計されています。",
      sections: [
        { h: "1. 保存されるデータ", b: "AIRMINDはアカウント登録や外部サーバー送信を行わず、フライト履歴・ルート設定・メモ・環境設定をお使いの端末内（localStorage）にのみ保存します。" },
        { h: "2. 端末権限の利用", b: "着陸通知・画面オン維持・機内音再生はユーザーが有効にした場合のみ動作し、位置情報（GPS）・カメラ・マイクは一切取得しません。" },
        { h: "3. データの管理と削除", b: "「設定 → データ管理」からいつでも旅の記録をバックアップ（.json）として書き出したり、端末内の全記録を完全に削除したりできます。ポストカードをリンクで送る場合、名前と文章はリンクの中（#以降）にのみ含まれ、サーバーには送信・保存されません。ただし、リンクを知っている人は誰でも読むことができ、送信後に取り消すことはできません。" },
        { h: "4. 外部トラッキングと問い合わせ", b: "広告SDKや行動追跡トラッカーは含まれていません。「カカオトークで送る」が表示される場合、はがきを送る画面を開くとカカオの共有機能を読み込み、このボタンで送ると名前と文章を含むリンクがカカオを経由して届きます。サポート窓口は各ストアのサポート欄または公式リポジトリからご連絡いただけます。" },
      ],
    },
    terms: {
      title: "利用規約",
      updated: "施行日：2026年12月20日",
      intro: "AIRMINDをご利用いただくための基本規約です。",
      sections: [
        { h: "1. サービス内容", b: "AIRMINDは集中時間を世界中の都市を結ぶフライト体験として可視化する集中タイマーアプリです。" },
        { h: "2. データの保管", b: "クラウド同期機能を利用するまでは記録が端末内にのみ保持されます。端末変更やブラウザデータ消去の前にバックアップ保存をおすすめします。" },
        { h: "3. 権利・出典表記", b: "地図の海岸線データはNatural Earth（パブリックドメイン）を使用しており、ポストカードや搭乗券のアートワークはAIRMINDに帰属します。" },
        { h: "4. 免責事項", b: "表示される飛行距離や到着時刻は集中サポートのための演出であり、実際の航空便の運航情報とは関係ありません。" },
      ],
    },
  },
} as const;

export function LegalDocument({ kind }: { kind: "privacy" | "terms" }) {
  const { locale, t } = useI18n();
  const doc = COPY[locale][kind];
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-5 pb-10">
      <div className="flex items-center justify-between gap-3">
        <Link href="/profile" className="tap inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-sm font-semibold text-ink-soft hover:text-ink">
          ← {t("nav.profile")}
        </Link>
        <span className="text-xs text-ink-soft">{doc.updated}</span>
      </div>
      <header className="rounded-3xl border border-line bg-card p-6">
        <p className="text-xs font-black tracking-[0.22em] text-accent">AIRMIND</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{doc.title}</h1>
        <p className="mt-2 text-sm text-ink-soft">{doc.intro}</p>
      </header>
      <div className="flex flex-col gap-3">
        {doc.sections.map((s) => (
          <section key={s.h} className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-bold text-ink">{s.h}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{s.b}</p>
          </section>
        ))}
      </div>
    </article>
  );
}

