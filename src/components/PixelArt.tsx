"use client";
import { useMemo, type ReactNode } from "react";

/** Small pictures for empty and error states, one letter per pixel. */
const COLORS: Record<string, string> = { r: "#c8322a", d: "#8f241e", n: "#283152", c: "#fbf3df", s: "#e2d3ae", w: "#8a5a3a", g: "#7a9a5a", y: "#f0c24a", b: "#7fb0e0", l: "#cfe2ee" };
const ART = {
  mailbox: ["....................", "......rrrrrrrr......", ".....rrrrrrrrrd.....", "....rrrrrrrrrrdd....", "....rrrrrrrrrrdd.yy.", "....rnnnnnnnnrdd.yy.", "....rnnnnnnnnrddyyy.", "....rrrrrrrrrrddy...", "....rrcccccrrrddy...", "....rrcsscsrrrdd....", "....rrcccccrrrdd....", "....rrrrrrrrrrdd....", ".......wwww.........", ".......wwww.........", ".......wwww.........", "..gg...wwww...gg....", ".gggggggggggggggggg."],
  lost: ["....................", "..bb..........lll...", ".bbbb........lllll..", "....................", "...............n....", ".............nnn....", "...........nccn.....", ".........ncccn......", ".......nccccn.......", ".....ncccscn........", "...nnnnncsn.........", "......nsccn.........", ".......nccn.........", "........nn..........", "..rr................", "....rr..............", "......rr............"],
  torn: ["....................", ".rsnsrsnsr..snsrsns.", ".s.......s.s......r.", ".nsssssss..ssssssss.", ".snnnnnss.ssrrrrssn.", ".rssssss..sssryyrss.", ".snnnnss.sssrrrrssr.", ".nssssss..ssssssss..", ".snnnsss.sssssssssn.", ".rsssss..sssnnnnsss.", ".ssssssss.ssssssss..", ".nsrsnsrs..nsrsnsrr.", "....................", ".........d..........", "........d.d........."],
} as const;
export type ArtName = keyof typeof ART;

export function PixelArt({ name, className = "" }: { name: ArtName; className?: string }) {
  const rows = ART[name];
  const paths = useMemo(() => {
    const d: Record<string, string> = {};
    rows.forEach((row, y) => [...row].forEach((k, x) => { if (COLORS[k]) d[k] = `${d[k] ?? ""}M${x} ${y}h1v1h-1z`; }));
    return Object.entries(d);
  }, [rows]);
  return <svg viewBox={`0 0 20 ${rows.length}`} className={className} shapeRendering="crispEdges" aria-hidden="true">{paths.map(([k, d]) => <path key={k} d={d} fill={COLORS[k]} />)}</svg>;
}

/** Nothing here yet, or something went wrong: what it means in one line, and what to do next. */
export function StateCard({ art, title, body, children, bare = false, heading: Title = "p" }: { art: ArtName; title: string; body?: string; children?: ReactNode; bare?: boolean; heading?: "p" | "h1" }) {
  return (
    <div className={`flex flex-col items-center gap-2 px-5 py-7 text-center ${bare ? "" : "rounded-2xl border border-dashed border-line"}`} data-state={art}>
      <PixelArt name={art} className="float-soft h-20" />
      <Title className="mt-1 text-lg font-bold">{title}</Title>
      {body && <p className="max-w-sm text-sm text-ink-soft">{body}</p>}
      {children && <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
