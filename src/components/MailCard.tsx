"use client";
import type { ReactNode } from "react";
import { getCity, getCountry } from "@/data";
import type { PassJob, PostcardJob } from "@/features/art/jobs";
import type { Mail } from "@/features/mail/mail";
import { lightAt } from "@/features/postcards/styles";
import { legDistanceKm } from "@/features/travel/graph";
import { useI18n } from "@/i18n/react";
import { localClock } from "@/features/travel/localTime";
import { ArtImage } from "./ArtImage";

/** The picture side of a postcard, dated in the city's own local time. */
export type Card = Pick<Mail, "cityId" | "fromId" | "arrivedAt" | "focusMinutes" | "style"> & { foil?: boolean };
export const mailJob = (m: Card): PostcardJob => ({
  kind: "postcard", cityId: m.cityId, fromId: m.fromId, arrivedAt: m.arrivedAt, focusMinutesAtArrival: m.focusMinutes, timeZone: getCity(m.cityId).tz,
  light: lightAt(m.arrivedAt, getCity(m.cityId).tz), style: m.style, foil: m.foil,
});

/** The boarding pass that belongs to a card, rebuilt from what travelled with it. */
export function mailPassJob(m: Mail): PassJob | null {
  if (!m.pass) return null;
  const km = legDistanceKm(m.fromId, m.cityId);
  return { kind: "pass", input: { fromId: m.fromId, toId: m.cityId, boardedAt: m.pass.boardedAt, arrivedAt: m.arrivedAt, kmPerMinute: m.pass.kmPerMinute, minutesFlown: km / m.pass.kmPerMinute, sessions: 1, seq: m.pass.seq, name: m.name, seatPref: m.pass.crew ? "crew" : "window", timeZone: getCity(m.cityId).tz } };
}

/** A postcard that turns over: the city's picture in front, handwriting, stamp and postmark behind. */
export function FlipCard({ card, flipped, special = false, footer = "", children }: {
  card: Card; flipped: boolean; special?: boolean; footer?: string; children: ReactNode;
}) {
  const { t, name, date, fmt } = useI18n();
  const city = getCity(card.cityId), from = getCity(card.fromId), country = getCountry(city.countryCode);
  const km = card.cityId === card.fromId ? 0 : legDistanceKm(card.fromId, card.cityId);
  return (
    <div className="pc-stage">
      <div className={`pc-card ${flipped ? "is-flipped" : ""}`}>
        <div className={`pc-face ${special ? "airmail-frame shadow-xl" : ""}`} aria-hidden={flipped}>
          <ArtImage eager job={mailJob(card)} alt={`${name(city.name)}, ${name(country.name)}`} className="rounded-lg shadow-lg" />
        </div>
        <div className={`pc-face pc-back @container flex flex-col overflow-hidden rounded-lg shadow-lg ${card.style === "airmail" ? "pc-back-air" : ""}`} aria-hidden={!flipped}>
          {/* a real card back: message on the left, stamp and address lines on the right, one rule between */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 pt-0.5">
              <p className="text-[max(9px,2.9cqw)] font-black tracking-[0.3em]">POST CARD</p>
              <p className="mt-1 inline-block bg-[#2b4a8c] px-1.5 py-px text-[max(8px,2cqw)] font-bold tracking-[0.12em] text-white">PAR AVION · AIR MAIL</p>
            </div>
            <ArtImage job={{ kind: "stamp", cityId: city.id, arrivedAt: card.arrivedAt, timeZone: city.tz }} alt="" className="w-[27cqw] shrink-0" />
          </div>
          <div className="mt-[1.5cqw] grid min-h-0 flex-1 grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] text-left">
            <div className="flex min-h-0 flex-col justify-center border-r border-[#b9a87e] pr-[3cqw]">{children}</div>
            <dl className="flex min-w-0 flex-col justify-end pl-[3cqw] text-[max(9px,2.3cqw)] leading-tight">
              <div className="pc-line font-bold">{name(city.name)}, {name(country.name)}</div>
              <div className="pc-line tabular">{date(card.arrivedAt, city.tz, { dateStyle: "medium" })} {localClock(card.arrivedAt, city.tz)}</div>
              <div className="pc-line tabular">{km > 0 ? `${from.code} → ${city.code} · ${fmt(Math.round(km))} km` : city.code}</div>
              <div className="pc-line tabular">{t("postcard.totalFocus", { minutes: Math.round(card.focusMinutes) })}</div>
            </dl>
          </div>
          <div className="mt-[1.5cqw] flex items-center justify-between text-[9px] font-mono text-[#5f5b66]"><span>AIRMIND</span><span>{footer}</span></div>
        </div>
      </div>
    </div>
  );
}

/** Handwriting sized to the card itself, so the longest message fits on a small phone and a short one fills the space. */
export function CardText({ text }: { text: string }) {
  const n = [...text].length;
  const size = n > 50 ? "text-[max(11px,3.5cqw)]" : n > 25 ? "text-[4.2cqw]" : "text-[5.4cqw]";
  // Korean reads better broken between words; Japanese and Chinese have none to break at
  return <p className={`font-semibold leading-snug [overflow-wrap:anywhere] ${/[\uac00-\ud7a3]/.test(text) ? "[word-break:keep-all]" : ""} ${size}`}>{text}</p>;
}

/** What someone wrote by hand, and their name. */
export function Handwriting({ message, name, to }: { message: string; name: string; to?: string }) {
  const { t } = useI18n();
  return (
    <>
      {to && <p className="mb-1 shrink-0 truncate text-[max(11px,3.3cqw)] font-bold text-[#a83225]" data-card-to="">{t("to.onCard", { name: to })}</p>}
      <CardText text={message} />
      {name && <p className="mt-1.5 shrink-0 truncate text-right text-xs font-bold text-[#a83225]">— {name}</p>}
    </>
  );
}
