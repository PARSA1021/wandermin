"use client";
import type { ArtJob } from "@/features/art/jobs";
import { artUrl } from "./artClient";

/** One picture of the week: heading, up to four postcards, and the numbers. */
export async function recapPng(o: { title: string; period: string; stats: string; cards: ArtJob[]; line?: string }): Promise<File> {
  const W = 1200, pad = 72, inner = W - pad * 2, cards = o.cards.slice(0, 4), cols = cards.length > 1 ? 2 : 1, gap = 28;
  const cw = Math.floor((inner - gap * (cols - 1)) / cols), ch = Math.round((cw * 164) / 240), rows = Math.ceil(cards.length / cols);
  const gridH = rows ? rows * ch + (rows - 1) * gap + 56 : 0, H = 330 + gridH + (o.line ? 90 : 0) + 130;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, W, H);
  const font = (w: number, px: number) => { g.font = `${w} ${px}px ${getComputedStyle(document.body).fontFamily}`; };
  const fit = (text: string, w: number, px: number) => { do font(w, px); while (g.measureText(text).width > inner && (px -= 2) > 18); };
  g.fillStyle = "#5f5b66"; font(600, 30); g.fillText(o.period, pad, 110);
  g.fillStyle = "#283152"; fit(o.title, 800, 60); g.fillText(o.title, pad, 190);
  fit(o.stats, 600, 32); g.fillText(o.stats, pad, 252);
  g.imageSmoothingEnabled = false;
  const imgs = await Promise.all(cards.map(async (job) => { const i = new Image(); i.src = await artUrl(job); await i.decode(); return i; }));
  imgs.forEach((img, i) => {
    const alone = cols === 2 && i === imgs.length - 1 && imgs.length % 2 === 1;
    g.drawImage(img, alone ? pad + (inner - cw) / 2 : pad + (i % cols) * (cw + gap), 306 + Math.floor(i / cols) * (ch + gap), cw, ch);
  });
  let y = 306 + gridH + 24;
  if (o.line) { g.fillStyle = "#283152"; fit(`“${o.line}”`, 700, 36); g.fillText(`“${o.line}”`, pad, y + 14); y += 90; }
  g.fillStyle = "#5f5b66"; font(700, 26); g.fillText("AIRMIND · wandermin.vercel.app", pad, H - 56);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
  return new File([blob], "airmind-week.png", { type: "image/png" });
}
