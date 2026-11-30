/**
 * Game-balance values. Each completed session stores the rate that was in force when it
 * finished, so switching speed modes never rewrites past arrivals.
 */
export type SpeedMode = "express" | "real";

export const SPEED_RATES: Record<SpeedMode, number> = {
  /** Supersonic focus cruise (3,000 km/h): 25 min ≈ 1,250 km, so one Pomodoro reaches neighbouring hubs. */
  express: 50,
  /** Real commercial jetliner cruise (~900 km/h). */
  real: 15,
} as const;

export const rateOf = (mode?: SpeedMode): number => SPEED_RATES[mode === "real" ? "real" : "express"];

export const TRAVEL_CONFIG = {
  kmPerMinute: SPEED_RATES.express,
  /** Number of next-destination suggestions in guided mode. */
  guidedSuggestions: 3,
} as const;
