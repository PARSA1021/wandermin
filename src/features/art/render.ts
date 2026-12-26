/**
 * Pure art rendering for the UI: builds the pixel canvas for a postcard or a boarding pass and
 * returns raw RGBA pixels. Runs inside a Web Worker (see art.worker.ts), so the 30 illustrated
 * scenes never load on — or block — the main thread.
 */
import { buildPostcardContent, composePostage, composePostcard, POSTAGE_H, POSTAGE_W, CARD_W, CARD_H } from "@/features/postcards/template";
import { getScene } from "@/features/postcards/scenes";
import { buildBoardingPass, composeBoardingPass, passAccent, PASS_W, PASS_H } from "@/features/tickets/boarding-pass";

import type { ArtJob, ArtResult } from "./jobs";
export type { ArtJob, ArtResult, PassJob, PostcardJob, StampJob } from "./jobs";
export { artKey } from "./jobs";

export function renderArt(job: ArtJob): ArtResult | null {
  if (job.kind === "postcard") {
    const scene = getScene(job.cityId);
    if (!scene) return null;
    const card = composePostcard(buildPostcardContent(job), scene, job);
    return { width: CARD_W, height: CARD_H, pixels: card.toRGBA() };
  }
  if (job.kind === "stamp") {
    const scene = getScene(job.cityId);
    if (!scene) return null;
    const c = composePostage(buildPostcardContent({ ...job, fromId: job.cityId, focusMinutesAtArrival: 0 }), scene);
    return { width: POSTAGE_W, height: POSTAGE_H, pixels: c.toRGBA() };
  }
  const pass = composeBoardingPass(buildBoardingPass(job.input), passAccent(job.input.toId));
  return { width: PASS_W, height: PASS_H, pixels: pass.toRGBA() };
}
