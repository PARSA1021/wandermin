/** What a postcard can look like — no drawing code here, so the UI and the mail link can use it freely. */
export const CARD_STYLES = ["classic", "poster", "airmail", "midnight"] as const;
export type CardStyle = (typeof CARD_STYLES)[number];
export const isCardStyle = (v: unknown): v is CardStyle => CARD_STYLES.includes(v as CardStyle);

export type Light = "dawn" | "day" | "golden" | "night";

export interface CardLook {
  style?: CardStyle;
  /** Light of the hour you landed; without it the scene keeps the colours it was drawn in. */
  light?: Light;
  /** Gold-foil edge for a flight flown without a single pause. */
  foil?: boolean;
}

/** Local hour (0–23) in that zone → the light on the card. */
export function lightAt(at: number, timeZone: string): Light {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(new Date(at)));
  return h >= 5 && h < 8 ? "dawn" : h >= 8 && h < 17 ? "day" : h >= 17 && h < 20 ? "golden" : "night";
}
