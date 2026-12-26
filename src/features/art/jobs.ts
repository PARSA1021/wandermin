/** Art job shapes and cache keys — kept free of drawing code so the UI can import them without pulling in the scenes. */
import type { BoardingPassInput } from "@/features/tickets/boarding-pass-content";
import type { CardLook } from "@/features/postcards/styles";

export interface PostcardJob extends CardLook { kind: "postcard"; cityId: string; fromId: string; arrivedAt: number; focusMinutesAtArrival: number; timeZone: string; /** Faded "not yet visited" look, baked into the pixels. */ ghost?: boolean }
export interface PassJob { kind: "pass"; input: BoardingPassInput }
/** The cancelled postage stamp on the back of a card. */
export interface StampJob { kind: "stamp"; cityId: string; arrivedAt: number; timeZone: string }
export type ArtJob = PostcardJob | PassJob | StampJob;
export interface ArtResult { width: number; height: number; pixels: Uint8ClampedArray }

/** Stable cache key for a job (ignores sub-15-second changes to live minutes). */
export function artKey(job: ArtJob): string {
  if (job.kind === "postcard") return `pc|${job.cityId}|${job.fromId}|${job.arrivedAt}|${Math.round(job.focusMinutesAtArrival)}|${job.timeZone}${job.ghost ? "|g" : ""}|${job.style ?? "classic"}|${job.light ?? "day"}${job.foil ? "|f" : ""}`;
  if (job.kind === "stamp") return `ps|${job.cityId}|${job.arrivedAt}|${job.timeZone}`;
  const i = job.input;
  return `bp5|${i.fromId}|${i.toId}|${i.boardedAt}|${Math.floor(i.minutesFlown * 4)}|${i.sessions}|${i.arrivedAt ?? ""}|${i.timeZone}|${i.seatPref ?? "w"}|${i.seq ?? 1}|${i.name ?? ""}`;
}
