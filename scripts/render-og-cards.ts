/** Link previews for postcards sent as links: one 1200×630 picture per city → public/og/cards/<city>.png */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CITIES } from "@/data";
import { getScene } from "@/features/postcards/scenes";
import { buildPostcardContent, renderPostcardSvg } from "@/features/postcards/template";

const OUT = "public/og/cards";
mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "og-"));
for (const c of CITIES) {
  const scene = getScene(c.id);
  if (!scene) throw new Error(`No scene for ${c.id}`);
  const card = renderPostcardSvg(buildPostcardContent({ cityId: c.id, fromId: c.id, arrivedAt: Date.UTC(2026, 0, 1), focusMinutesAtArrival: 0, timeZone: c.tz }), scene);
  // only the picture: the date and route printed below it belong to nobody's real flight
  const picture = card.replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" x="24" y="37.7" width="1152" height="555.4" viewBox="8 8 224 108" shape-rendering="crispEdges">');
  const svg = join(tmp, `${c.id}.svg`);
  writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#f4ecd8"/>${picture}</svg>`);
  execFileSync("rsvg-convert", ["-o", `${OUT}/${c.id}.png`, svg]);
}
console.log(`${CITIES.length} link previews written to ${OUT}`);
