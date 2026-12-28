"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CITIES, getCity, getCountry } from "@/data";
import { firstFlightMinutes, paceOf, pathMinutes } from "@/features/travel/time";
import { LAND_PATH } from "@/features/map/land";
import { MAP_H, MAP_W, fitBox, panBox, projX, projY, zoomBox, type Box } from "@/features/map/projection";
import { elapsedMs } from "@/features/focus/timer";
import { legDistanceKm, shortestPath } from "@/features/travel/graph";
import { localClock } from "@/features/travel/localTime";
import { fitSessionMinutes } from "@/features/travel/next";
import { greatCircleLine, interpolateGreatCircle } from "@/lib/geo";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { useNow } from "./hooks";
import { buzz, startSession } from "./session";

type Pt = [number, number];
const toXY = ([lng, lat]: Pt): Pt => [projX(lng), projY(lat)];
const pathOf = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** Great-circle leg as SVG path(s); a leg crossing the antimeridian is also drawn shifted by one world. */
function legPaths(from: { lat: number; lng: number }, to: { lat: number; lng: number }, t0 = 0, t1 = 1): string[] {
  const n = 48;
  const pts: Pt[] = [];
  const all = greatCircleLine(from, to, n);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (t < t0 - 1e-9 || t > t1 + 1e-9) continue;
    pts.push(all[i]!);
  }
  if (t0 > 0 && t0 < 1) { const p = interpolateGreatCircle(from, to, t0); pts.unshift(unwrapNear([p.lng, p.lat], pts[0])); }
  if (t1 < 1 && t1 > 0) { const p = interpolateGreatCircle(from, to, t1); pts.push(unwrapNear([p.lng, p.lat], pts.at(-1))); }
  if (pts.length < 2) return [];
  const xy = pts.map(toXY);
  const out = [pathOf(xy)];
  const minX = Math.min(...xy.map((p) => p[0])), maxX = Math.max(...xy.map((p) => p[0]));
  if (maxX > MAP_W) out.push(pathOf(xy.map(([x, y]) => [x - MAP_W, y])));
  if (minX < 0) out.push(pathOf(xy.map(([x, y]) => [x + MAP_W, y])));
  return out;
}
function unwrapNear(p: Pt, ref?: Pt): Pt {
  if (!ref) return p;
  let lng = p[0];
  while (lng - ref[0] > 180) lng -= 360;
  while (lng - ref[0] < -180) lng += 360;
  return [lng, p[1]];
}

function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const [ax, ay] = [projX(a.lng), projY(a.lat)];
  let bx = projX(b.lng);
  if (bx - ax > MAP_W / 2) bx -= MAP_W;
  if (ax - bx > MAP_W / 2) bx += MAP_W;
  return (Math.atan2(projY(b.lat) - ay, bx - ax) * 180) / Math.PI;
}

/** Interpolate the viewBox for a short, calm zoom (skipped with reduced motion or active manual pan/zoom). */
function useAnimatedBox(target: Box, instant: boolean): Box {
  const [box, setBox] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setBox(target); from.current = target; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 450), e = 1 - Math.pow(1 - t, 3);
      const b = { x: a.x + (target.x - a.x) * e, y: a.y + (target.y - a.y) * e, w: a.w + (target.w - a.w) * e, h: a.h + (target.h - a.h) * e };
      setBox(b); from.current = b;
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target.x, target.y, target.w, target.h, instant]); // eslint-disable-line react-hooks/exhaustive-deps
  return box;
}

interface Label { key: string; id: string; x: number; y: number; anchor: "start" | "end"; size: number }

/** Greedy label placement: right-above, right-below, left-above, left-below — first spot that is clear. */
function placeLabels(ids: string[], s: (n: number) => number): Label[] {
  const size = s(6.5), pad = s(4);
  const taken: { x0: number; x1: number; y0: number; y1: number }[] = ids.map((id) => {
    const c = getCity(id), x = projX(c.lng), y = projY(c.lat), r = s(3.5);
    return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
  });
  const overlaps = (b: (typeof taken)[number]) => taken.some((t) => b.x0 < t.x1 && b.x1 > t.x0 && b.y0 < t.y1 && b.y1 > t.y0);
  const seen = new Set<string>();
  const out: Label[] = [];
  ids.forEach((id, i) => {
    if (seen.has(id)) return;
    seen.add(id);
    const c = getCity(id), x = projX(c.lng), y = projY(c.lat);
    const w = [...c.name.en].length * size * 0.62 + size * 0.5;
    const options = [
      { anchor: "start" as const, tx: x + pad, ty: y - pad * 0.6 },
      { anchor: "start" as const, tx: x + pad, ty: y + pad + size * 0.6 },
      { anchor: "end" as const, tx: x - pad, ty: y - pad * 0.6 },
      { anchor: "end" as const, tx: x - pad, ty: y + pad + size * 0.6 },
    ];
    const box = (o: (typeof options)[number]) => ({ x0: o.anchor === "start" ? o.tx : o.tx - w, x1: o.anchor === "start" ? o.tx + w : o.tx, y0: o.ty - size, y1: o.ty + size * 0.25 });
    const pick = options.find((o) => !overlaps(box(o))) ?? options[0]!;
    taken.push(box(pick));
    out.push({ key: `${id}-${i}`, id, x: pick.tx, y: pick.ty, anchor: pick.anchor, size });
  });
  return out;
}

export function WorldMap() {
  const { state, journey, dispatch } = useApp();
  const { t, name, fmt } = useI18n();
  const router = useRouter();
  const [mode, setMode] = useState<"route" | "world">("route");
  const [customBox, setCustomBox] = useState<Box | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; box: Box } | null>(null);
  const didDrag = useRef(false);
  const active = state.active?.kind === "focus" ? state.active : null;
  const now = useNow(5_000, !!active || !!selectedId);
  const plan = state.plan;

  const model = useMemo(() => {
    if (!plan || !journey) return null;
    const ids = [plan.departureId, ...plan.stops];
    const leg = journey.currentLeg;
    const liveKm = leg ? Math.min(leg.legKm, leg.travelledKm + (active ? (elapsedMs(active, now) / 60000) * active.kmPerMinute : 0)) : 0;
    const progress = leg ? liveKm / leg.legKm : 0;
    const here = leg && progress > 0 ? interpolateGreatCircle(getCity(leg.fromId), getCity(leg.toId), progress) : getCity(journey.lastCityId);
    const heading = leg ? bearing(here, getCity(leg.toId)) : 0;
    const visited = new Set([plan.departureId, ...journey.arrivals.map((a) => a.cityId)]);
    const anchorFrom = leg && leg.travelledKm > 0 ? leg.toId : journey.lastCityId;
    return { ids, leg, progress, here, heading, visited, done: journey.arrivals.length, anchorFrom };
  }, [plan, journey, active, now]);

  const pace = paceOf(state.settings.speedMode);
  const previewRoute = useMemo(() => {
    if (!model || !selectedId || selectedId === model.anchorFrom) return null;
    const path = shortestPath(model.anchorFrom, selectedId);
    if (!path || path.length < 2) return null;
    const km = path.slice(1).reduce((sum, id, i) => sum + legDistanceKm(path[i]!, id), 0);
    return { path, km, minutes: pathMinutes(path, pace), via: path.slice(1, -1) };
  }, [model, selectedId, pace]);

  const autoTarget = useMemo<Box>(() => {
    if (!model || mode === "world") return { x: 0, y: 0, w: MAP_W, h: MAP_H };
    const pts: [number, number][] = model.ids.map((id) => { const c = getCity(id); return [projX(c.lng), projY(c.lat)]; });
    pts.push([projX(model.here.lng), projY(model.here.lat)]);
    const spread = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
    return spread > MAP_W * 0.55 ? { x: 0, y: 0, w: MAP_W, h: MAP_H } : fitBox(pts, 36, 140);
  }, [model, mode]);
  const box = useAnimatedBox(customBox ?? autoTarget, state.settings.reduceMotion || customBox !== null);
  if (!model || !plan) return null;

  const u = box.w / MAP_W;
  const s = (n: number) => n * Math.max(u, 0.14) * 2.2;
  const routeLegs = model.ids.slice(1).map((to, i) => ({ from: getCity(model.ids[i]!), to: getCity(to), i }));
  const selectedCity = selectedId ? getCity(selectedId) : null;

  const zoomStep = (factor: number) => {
    buzz(6);
    setCustomBox((b) => zoomBox(b ?? box, factor));
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (Math.abs(e.deltaY) < 1) return;
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    const nx = rect && rect.width > 0 ? Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) : 0.5;
    const ny = rect && rect.height > 0 ? Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)) : 0.5;
    const factor = e.deltaY < 0 ? 0.85 : 1.18;
    setCustomBox((b) => zoomBox(b ?? box, factor, { nx, ny }));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    didDrag.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchStart.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), box: customBox ?? box };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    if (pointers.current.size === 2 && pinchStart.current) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (dist > 4 && pinchStart.current.dist > 4) {
        didDrag.current = true;
        const cx = ((a!.x + b!.x) / 2 - rect.left) / rect.width;
        const cy = ((a!.y + b!.y) / 2 - rect.top) / rect.height;
        const factor = pinchStart.current.dist / dist;
        setCustomBox(zoomBox(pinchStart.current.box, factor, { nx: Math.min(1, Math.max(0, cx)), ny: Math.min(1, Math.max(0, cy)) }));
      }
      return;
    }

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    if (Math.hypot(dx, dy) > 4) didDrag.current = true;
    if (!didDrag.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setCustomBox((b) => panBox(b ?? box, dx / rect.width, dy / rect.height));
  };

  const handlePointerEnd = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
  };

  const setDest = (launch: boolean) => {
    if (!selectedCity || state.active || selectedCity.id === model.anchorFrom) return;
    buzz(launch ? 20 : 10);
    dispatch({ type: "set-destination", cityId: selectedCity.id, now: Date.now() });
    if (launch && previewRoute) {
      const minutes = fitSessionMinutes(state.settings.defaultMinutes, firstFlightMinutes(previewRoute.path, pace) * 60_000);
      startSession(dispatch, state.settings, {
        minutes,
        activity: state.settings.activity,
        customActivity: state.settings.activity === "custom" ? state.settings.customActivity || undefined : undefined,
        note: state.draftNote || undefined,
      });
      router.push("/focus");
    }
    setSelectedId(null);
  };

  return (
    <figure className="overflow-hidden rounded-3xl border border-line bg-card">
      <div className="relative">
        <svg ref={svgRef} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          className="block aspect-[720/284] w-full touch-none select-none cursor-grab active:cursor-grabbing"
          role="img" aria-label={t("map.label")}>
          <defs>
            <pattern id="wm-dots" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="var(--color-map-land)" /><circle cx="2" cy="2" r="0.55" fill="var(--color-map-land-dot)" /></pattern>
          </defs>
          <rect x={-MAP_W} y={-MAP_H} width={MAP_W * 3} height={MAP_H * 3} fill="var(--color-map-sea)" onClick={() => setSelectedId(null)} />
          {[-60, -30, 0, 30, 60].map((lat) => <line key={lat} x1={0} x2={MAP_W} y1={projY(lat)} y2={projY(lat)} stroke="var(--color-map-grid)" strokeWidth={s(0.5)} />)}
          {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((lng) => <line key={lng} y1={0} y2={MAP_H} x1={projX(lng)} x2={projX(lng)} stroke="var(--color-map-grid)" strokeWidth={s(0.5)} />)}
          <path d={LAND_PATH} fill="url(#wm-dots)" stroke="var(--color-map-coast)" strokeWidth={s(0.6)} strokeLinejoin="round" onClick={() => setSelectedId(null)} />

          {/* Preview shortest path when inspecting a city */}
          {previewRoute && previewRoute.path.slice(1).map((toId, idx) => {
            const f = getCity(previewRoute.path[idx]!), to = getCity(toId);
            return legPaths(f, to, 0, 1).map((d, k) => (
              <path key={`p-${idx}-${k}`} d={d} fill="none" stroke="var(--color-sky)" strokeOpacity={0.75} strokeWidth={s(1.4)} strokeDasharray={`${s(2)} ${s(2.5)}`} strokeLinecap="round" />
            ));
          })}

          {/* every city we can fly to (interactive pins) */}
          {CITIES.map((c) => {
            const cx = projX(c.lng), cy = projY(c.lat), isSel = selectedId === c.id;
            return (
              <g key={c.id} role="button" tabIndex={0} aria-label={`${name(c.name)} (${name(getCountry(c.countryCode).name)})`}
                onClick={(e) => { e.stopPropagation(); if (didDrag.current) return; buzz(6); setSelectedId(isSel ? null : c.id); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedId(isSel ? null : c.id); } }}
                className="cursor-pointer outline-none">
                <circle cx={cx} cy={cy} r={s(5.5)} fill="transparent" />
                {isSel && <circle cx={cx} cy={cy} r={s(4.6)} fill="none" stroke="var(--color-sky)" strokeWidth={s(1.4)} />}
                <circle cx={cx} cy={cy} r={s(isSel ? 2.6 : 1.7)} fill={isSel ? "var(--color-sky)" : "var(--color-map-city)"} />
              </g>
            );
          })}

          {/* the route: flown legs solid, the rest dashed */}
          {routeLegs.map(({ from, to, i }) => {
            const flownT = i < model.done ? 1 : model.leg && model.leg.index === i ? model.progress : 0;
            return (
              <g key={i} pointerEvents="none">
                {flownT < 1 && legPaths(from, to, flownT, 1).map((d, k) => <path key={`r${k}`} d={d} fill="none" stroke="var(--color-accent)" strokeOpacity={0.55} strokeWidth={s(1.4)} strokeDasharray={`${s(3)} ${s(3)}`} strokeLinecap="round" />)}
                {flownT > 0 && legPaths(from, to, 0, flownT).map((d, k) => <path key={`f${k}`} d={d} fill="none" stroke="var(--color-accent)" strokeWidth={s(2)} strokeLinecap="round" />)}
              </g>
            );
          })}

          {/* stops, labelled */}
          {model.ids.map((id, i) => {
            const c = getCity(id), x = projX(c.lng), y = projY(c.lat), seen = model.visited.has(id);
            return <circle key={`${id}-${i}`} cx={x} cy={y} r={s(3)} fill={seen ? "var(--color-accent)" : "var(--color-card)"} stroke="var(--color-accent)" strokeWidth={s(1.3)} pointerEvents="none" />;
          })}
          {placeLabels(model.ids, s).map((l) => (
            <text key={l.key} x={l.x} y={l.y} textAnchor={l.anchor} fontSize={l.size} fontWeight={700} fill="var(--color-ink)" stroke="var(--color-card)" strokeWidth={l.size * 0.3} paintOrder="stroke" pointerEvents="none">{name(getCity(l.id).name)}</text>
          ))}

          {/* the plane */}
          <g transform={`translate(${projX(model.here.lng)} ${projY(model.here.lat)}) rotate(${model.heading}) scale(${s(1)})`} role="img" aria-label={t("map.you")} pointerEvents="none">
            <circle r="7" fill="var(--color-ink)" opacity="0.15" />
            <path d="M6 0 L-2 -1.2 L-4 -5 L-5.5 -5 L-4.2 -1 L-6 -0.8 L-7 -2.5 L-8 -2.5 L-7.2 0 L-8 2.5 L-7 2.5 L-6 0.8 L-4.2 1 L-5.5 5 L-4 5 L-2 1.2 Z" fill="var(--color-ink)" />
          </g>
        </svg>
        <div className="absolute right-3 top-3 flex overflow-hidden rounded-full border border-line bg-card/90 text-xs font-semibold shadow-sm backdrop-blur">
          {(["route", "world"] as const).map((m) => (
            <button key={m} onClick={() => { setMode(m); setCustomBox(null); }} aria-pressed={mode === m && !customBox} className={`min-h-9 px-3 ${mode === m && !customBox ? "bg-ink text-paper" : "text-ink-soft"}`}>{t(m === "route" ? "map.route" : "map.world")}</button>
          ))}
        </div>
        <div className="absolute bottom-3 right-3 flex items-center overflow-hidden rounded-full border border-line bg-card/90 text-xs font-bold shadow-sm backdrop-blur" role="group" aria-label={t("map.zoomLabel")}>
          <button type="button" onClick={() => zoomStep(0.72)} aria-label={t("map.zoomIn")} className="tap grid h-9 w-9 place-items-center text-ink hover:bg-paper-deep">+</button>
          <span className="h-4 w-px bg-line" aria-hidden="true" />
          <button type="button" onClick={() => zoomStep(1.38)} aria-label={t("map.zoomOut")} className="tap grid h-9 w-9 place-items-center text-ink hover:bg-paper-deep">−</button>
          {customBox && (
            <>
              <span className="h-4 w-px bg-line" aria-hidden="true" />
              <button type="button" onClick={() => { buzz(6); setCustomBox(null); }} aria-label={t("map.resetZoom")} className="tap grid h-9 px-2.5 place-items-center text-xs text-ink-soft hover:bg-paper-deep">↺</button>
            </>
          )}
        </div>
      </div>

      {selectedCity ? (
        <div className="rise flex flex-col gap-3 border-t border-line bg-paper/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-xs font-bold text-paper">{selectedCity.code}</span>
              <b className="text-base">{name(selectedCity.name)}</b>
              <span className="text-xs text-ink-soft">· {name(getCountry(selectedCity.countryCode).name)}</span>
              {model.visited.has(selectedCity.id) && <span className="rounded-full bg-ok/15 px-2 py-0.5 text-xs font-bold text-ok">✓ {t("journey.arrived")}</span>}
            </div>
            <p className="mt-1 text-xs text-ink-soft tabular">
              {t("arrival.landmark")}: {name(selectedCity.landmark.name)} · {localClock(now, selectedCity.tz)}
              {previewRoute && <> · {t("destination.minutes", { km: fmt(Math.round(previewRoute.km)), minutes: previewRoute.minutes })}</>}
              {previewRoute && previewRoute.via.length > 0 && <> · {t("destination.via", { stops: previewRoute.via.map((id) => name(getCity(id).name)).join(", ") })}</>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!state.active && previewRoute && (
              <>
                <button type="button" onClick={() => setDest(false)} className="tap min-h-11 rounded-xl border border-ink px-3.5 text-xs font-semibold">
                  {t("map.setRoute")}
                </button>
                <button type="button" onClick={() => setDest(true)} className="tap min-h-11 rounded-xl bg-accent px-4 text-xs font-bold text-paper">
                  {t("destination.go")}
                </button>
              </>
            )}
            <button type="button" onClick={() => setSelectedId(null)} aria-label={t("common.close")} className="tap min-h-11 rounded-xl px-3 text-xs font-semibold text-ink-soft">
              ✕
            </button>
          </div>
        </div>
      ) : (
        <figcaption className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-ink-soft">
          <span>{t("map.tapHint")}</span>
          <span>{t("map.credit")}</span>
        </figcaption>
      )}
    </figure>
  );
}
