/** Equirectangular projection matching the baked land path (scripts/bake-land.ts). */
export const MAP_K = 2;
export const LAT_TOP = 84;
export const LAT_BOTTOM = -58;
export const MAP_W = 360 * MAP_K;
export const MAP_H = (LAT_TOP - LAT_BOTTOM) * MAP_K;

export const projX = (lng: number) => (lng + 180) * MAP_K;
export const projY = (lat: number) => (LAT_TOP - lat) * MAP_K;

export interface Box { x: number; y: number; w: number; h: number }

/** Smallest box around the points, padded and widened to the map's aspect ratio, kept in bounds. */
export function fitBox(points: [number, number][], pad = 40, minW = 160): Box {
  if (!points.length) return { x: 0, y: 0, w: MAP_W, h: MAP_H };
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  let x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  const x1 = Math.max(...xs) + pad, y1 = Math.max(...ys) + pad;
  const aspect = MAP_W / MAP_H;
  let w = Math.max(minW, x1 - x0), h = Math.max(minW / aspect, y1 - y0);
  if (w / h > aspect) h = w / aspect; else w = h * aspect;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  x0 = cx - w / 2; y0 = cy - h / 2;
  if (w >= MAP_W || h >= MAP_H) return { x: 0, y: 0, w: MAP_W, h: MAP_H };
  x0 = Math.min(Math.max(0, x0), MAP_W - w);
  y0 = Math.min(Math.max(0, y0), MAP_H - h);
  return { x: x0, y: y0, w, h };
}

const ASPECT = MAP_W / MAP_H;
const MIN_ZOOM_W = 90;

/** Clamp any camera box to [MIN_ZOOM_W, MAP_W] preserving map aspect ratio and frame edges. */
export function clampBox(box: Box): Box {
  const w = Math.min(MAP_W, Math.max(MIN_ZOOM_W, box.w));
  const h = w / ASPECT;
  const x = Math.min(Math.max(0, box.x), MAP_W - w);
  const y = Math.min(Math.max(0, box.y), MAP_H - h);
  return { x, y, w, h };
}

/** Zoom box around normalized screen point (nx, ny in 0..1); factor < 1 zooms in. */
export function zoomBox(box: Box, factor: number, anchor = { nx: 0.5, ny: 0.5 }): Box {
  const nextW = Math.min(MAP_W, Math.max(MIN_ZOOM_W, box.w * factor));
  const nextH = nextW / ASPECT;
  const ax = box.x + box.w * anchor.nx;
  const ay = box.y + box.h * anchor.ny;
  return clampBox({ x: ax - nextW * anchor.nx, y: ay - nextH * anchor.ny, w: nextW, h: nextH });
}

/** Pan box by fractional SVG width/height drag delta. */
export function panBox(box: Box, dxFrac: number, dyFrac: number): Box {
  return clampBox({ x: box.x - dxFrac * box.w, y: box.y - dyFrac * box.h, w: box.w, h: box.h });
}
