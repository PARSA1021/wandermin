/**
 * Cover colours for the AIRMIND keepsake passport. Real passports come almost entirely in reds, blues,
 * greens and black; these borrow only the colour, never a state's emblem or name.
 */
export const COVERS = {
  burgundy: { cover: "#5b1a28", foil: "#e3c27a", wave: "#8fa6c6" },
  navy: { cover: "#1d2b52", foil: "#e3c27a", wave: "#8fa6c6" },
  green: { cover: "#1f4a38", foil: "#e6cd8c", wave: "#94b8a0" },
  black: { cover: "#1b1c20", foil: "#d5d8de", wave: "#a3a8b3" },
  red: { cover: "#a3222b", foil: "#f3dda0", wave: "#d0a0a0" },
  sky: { cover: "#2c6a94", foil: "#f4f1e4", wave: "#8dbbd6" },
} as const;
export type CoverId = keyof typeof COVERS;
export const COVER_IDS = Object.keys(COVERS) as CoverId[];
export const isCover = (v: unknown): v is CoverId => typeof v === "string" && COVER_IDS.includes(v as CoverId);
