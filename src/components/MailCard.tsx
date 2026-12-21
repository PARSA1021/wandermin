"use client";
import type { ReactNode } from "react";
import { getCity, getCountry } from "@/data";
import type { PostcardJob } from "@/features/art/jobs";
import type { Mail } from "@/features/mail/mail";
import { legDistanceKm } from "@/features/travel/graph";
import { useI18n } from "@/i18n/react";
import { ArtImage } from "./ArtImage";
import { Stamp, fmtDate } from "./Passport";

/** The picture side of a postcard, dated in the city's own local time. */
export const mailJob = (m: Pick<Mail, "cityId" | "fromId" | "arrivedAt" | "focusMinutes">): PostcardJob => ({
  kind: "postcard", cityId: m.cityId, fromId: m.fromId, arrivedAt: m.arrivedAt, focusMinutesAtArrival: m.focusMinutes, timeZone: getCity(m.cityId).tz,
});

/** A postcard that turns over: the city's picture in front, handwriting, stamp and postmark behind. */
export function FlipCard({ card, flipped, special = false, footer = "", children }: {
  card: Pick<Mail, "cityId" | "fromId" | "arrivedAt" | "focusMinutes">; flipped: boolean; special?: boolean; footer?: string; children: ReactNode;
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
        <div className="pc-face pc-back @container flex flex-col justify-between overflow-hidden rounded-lg border border-[#d6c39b] bg-[#efe3c6] p-3 text-[#283152] shadow-lg sm:p-4" aria-hidden={!flipped}>
          <div className="flex items-center justify-between border-b border-[#d3c29e] pb-1.5 text-[10px] font-black tracking-[0.22em]">
            <span>PAR AVION · AIR MAIL</span>
            <span className="text-[#a83225]">{from.code} → {city.code}</span>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] gap-3 py-2 text-left">
            <div className="flex min-h-0 flex-col justify-center border-r border-dashed border-[#c9b88e] pr-3">{children}</div>
            <div className="flex min-w-0 flex-col items-end justify-between">
              <Stamp size={44} info={{ code: country.code, label: country.postcardLabel, date: fmtDate(card.arrivedAt, city.tz), kind: "arrival" }} />
              <div className="w-full text-right text-[10px] leading-snug text-[#5f5b66]">
                <p className="font-bold text-[#283152]">{name(city.name)}</p>
                <p className="tabular">{date(card.arrivedAt, city.tz, { dateStyle: "medium" })}</p>
                {km > 0 && <p className="tabular">{fmt(Math.round(km))} km</p>}
                <p className="tabular">{t("postcard.totalFocus", { minutes: Math.round(card.focusMinutes) })}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono text-[#5f5b66]"><span>POSTMIN AIR</span><span>{footer}</span></div>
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
export function Handwriting({ message, name }: { message: string; name: string }) {
  return (
    <>
      <CardText text={message} />
      {name && <p className="mt-1.5 shrink-0 truncate text-right text-xs font-bold text-[#a83225]">— {name}</p>}
    </>
  );
}
