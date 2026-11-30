"use client";
/**
 * Renders a crisp 1080×1080 shareable Flight Log card (Pilot Rank, km, cities, countries, streak)
 * using the paper-and-ink visual language so travellers can share their progress cleanly.
 */
import { PLANE_BITS } from "./Takeoff";

export interface FlightSummaryCardInput {
  rankLabel: string;
  rankCode: string;
  kmLabel: string;
  kmValue: string;
  focusLabel: string;
  focusValue: string;
  citiesLabel: string;
  citiesValue: string;
  countriesLabel: string;
  countriesValue: string;
  streakLabel: string;
  streakValue: string;
  badgesLabel: string;
  badgesValue: string;
  slogan: string;
}

export async function shareFlightSummary(input: FlightSummaryCardInput, shareText: string): Promise<"shared" | "saved" | "cancelled"> {
  const S = 1080;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (!g) return "cancelled";

  // Paper background with subtle grain border
  g.fillStyle = "#f4ecd8";
  g.fillRect(0, 0, S, S);
  g.fillStyle = "#fbf6ea";
  g.fillRect(48, 48, S - 96, S - 96);
  g.strokeStyle = "#d9cba8";
  g.lineWidth = 4;
  g.strokeRect(48, 48, S - 96, S - 96);

  // Header band
  g.fillStyle = "#283152";
  g.fillRect(48, 48, S - 96, 152);

  const sans = "-apple-system, 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif";
  const mono = "ui-monospace, Menlo, Consolas, monospace";

  g.fillStyle = "#f4ecd8";
  g.font = `900 32px ${mono}`;
  g.fillText("WANDERMIN AIR · FLIGHT LOG", 96, 114);
  g.fillStyle = "#f2d9a0";
  g.font = `600 26px ${sans}`;
  g.fillText(input.slogan, 96, 164);

  // Pixel plane emblem
  g.fillStyle = "#f2d9a0";
  PLANE_BITS.forEach((row, j) => [...row].forEach((b, i) => { if (b === "#") g.fillRect(S - 196 + i * 11, 88 + j * 11, 11, 11); }));

  // Pilot Rank Hero Box
  g.fillStyle = "#b83a2b";
  g.fillRect(96, 248, 128, 60);
  g.fillStyle = "#fbf6ea";
  g.font = `900 30px ${mono}`;
  g.textAlign = "center";
  g.fillText(input.rankCode, 160, 289);

  g.textAlign = "left";
  g.fillStyle = "#283152";
  g.font = `800 54px ${sans}`;
  g.fillText(input.rankLabel, 248, 296);

  // Divider
  g.strokeStyle = "#d9cba8";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(96, 352);
  g.lineTo(S - 96, 352);
  g.stroke();

  // 2x3 Stats Grid
  const cells = [
    [input.kmLabel, input.kmValue],
    [input.focusLabel, input.focusValue],
    [input.citiesLabel, input.citiesValue],
    [input.countriesLabel, input.countriesValue],
    [input.streakLabel, input.streakValue],
    [input.badgesLabel, input.badgesValue],
  ];
  cells.forEach(([label, val], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 96 + col * 456;
    const y = 394 + row * 176;
    g.fillStyle = "#f4ecd8";
    g.fillRect(x, y, 424, 144);
    g.strokeStyle = "#d9cba8";
    g.lineWidth = 2;
    g.strokeRect(x, y, 424, 144);
    g.fillStyle = "#5f5b66";
    g.font = `700 24px ${sans}`;
    g.fillText(label!, x + 28, y + 48);
    g.fillStyle = "#283152";
    g.font = `800 48px ${sans}`;
    g.fillText(val!, x + 28, y + 112);
  });

  // Footer
  g.fillStyle = "#5f5b66";
  g.font = `600 24px ${mono}`;
  g.fillText("wandermin.vercel.app", 96, S - 88);

  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
  const file = new File([blob], "wandermin-flight-log.png", { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: "WANDERMIN", text: shareText }); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return "saved";
}

