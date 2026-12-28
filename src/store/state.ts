/**
 * App state and its pure transitions. Persisted as one JSON document (guest mode, on-device).
 * The storage adapter is separate so account sync can be added later without touching screens.
 */
import { isCardStyle, type CardStyle } from "@/features/postcards/styles";
import { isCover, type CoverId } from "@/features/passport/covers";
import type { SpeedMode } from "@/config/travel";
import { currentRate, paceOf } from "@/features/travel/time";
import { CITIES } from "@/data";
import { MIN_RECORD_MS, complete, pause, resume, startSession, type ActiveSession, type ActivityId, type SessionKind } from "@/features/focus/timer";
import { addSession, computeJourney, extendRouteTo, rerouteTo, routeRemainingKm, type CompletedSession, type TravelPlan } from "@/features/travel/journey";
import { checkMail, cleanLine, mailId, MAIL_NAME_MAX, type Mail, type ReceivedMail } from "@/features/mail/mail";
import { MIN_JOIN_MS, boardingFor, checkFlight, type Gate } from "@/features/together/together";
import { hasLeg } from "@/features/travel/graph";
import type { Locale } from "@/i18n/config";

export const STATE_VERSION = 1;

/** Longest line a user can leave about a session. */
export const LOG_MAX = 80;
const INBOX_MAX = 200;

export type CabinMode = "jet" | "night" | "rain";

export interface Settings {
  locale: Locale | null; // null = follow the browser
  reduceMotion: boolean;
  defaultMinutes: number;
  activity: ActivityId;
  customActivity: string;
  wakeLock: boolean;
  /** Opt-in in-flight cabin sound; also puts the flight on the lock screen via Media Session. */
  cabinSound: boolean;
  /** Cabin ambient audio volume (0..1). */
  cabinVolume: number;
  /** Cabin soundscape channel. */
  cabinMode: CabinMode;
  /** Opt-in lock-screen notification with the landing time. */
  lockNotice: boolean;
  installDismissed: boolean;
  /** "system" follows the device; light/dark override it. */
  theme: "system" | "light" | "dark";
  /** Lock-screen options panel open on the Focus screen. */
  showLockOptions: boolean;
  /** Show the view from the plane window inside the timer ring (off = classic timer). */
  windowView: boolean;
  /** Daily focus goal in minutes for streak and daily progress rewards. */
  dailyGoalMinutes: number;
  /** Flight speed mode: "express" (50 km/min) or "real" (15 km/min). */
  speedMode: SpeedMode;
  /** Automatically start a 5-minute break when a focus session lands/finishes naturally. */
  autoBreak: boolean;
  /** Boarding pass seat style: "window" (A/F window seat) or "crew" (CREW jumpseat). */
  seatPref: "window" | "crew";
  /** How the user signs the postcards they send. */
  penName: string;
  /** Colour of the keepsake passport's cover. */
  passportCover: CoverId;
  /** The one-time question about landing alerts has been answered. */
  noticeAsked: boolean;
  /** Monday ("2026-12-21") of the last weekly recap that was opened. */
  recapSeen: string;
}

export interface CancelledSession { id: string; cancelledAt: number; focusedMs: number }

export type Notice =
  | { kind: "completed-while-away"; minutes: number }
  | { kind: "break-over" }
  /** Part of the saved data could not be read; the original was kept aside for the user to save. */
  | { kind: "recovered" };

export interface AppState {
  version: number;
  settings: Settings;
  plan: TravelPlan | null;
  ledger: CompletedSession[];
  cancelled: CancelledSession[];
  active: ActiveSession | null;
  /** Arrivals the user has not yet seen the celebration for (city ids). */
  pendingArrivals: string[];
  /** One-off message: a session finished while the app was closed, or a break ended. */
  notice: Notice | null;
  /** The session cancelled most recently, kept briefly so the user can undo. */
  undo: { session: ActiveSession; cancelledAt: number } | null;
  /** A to-do carried over to the next flight ("not finished yet"). */
  draftNote: string;
  /** Session whose to-do the user hasn't answered yet ("did you get it done?"). */
  noteReview: string | null;
  /** Postcards other people sent, newest first. */
  inbox: ReceivedMail[];
  /** Someone the user is flying a reply to: offered as the recipient at the next arrival. */
  replyTo: { name: string; /** Chosen by the user before flying, rather than an answer to a card. */ write?: boolean } | null;
  /** The last few people postcards were sent to, newest first. */
  pals: string[];
  /** A flight with a friend that has not left yet. */
  gate: Gate | null;
  /** The last backup file saved, and when its reminder was last put off. */
  backup: { savedAt: number; sessions: number; snoozedAt: number };
}

export const initialState = (): AppState => ({
  version: STATE_VERSION,
  settings: { locale: null, reduceMotion: false, defaultMinutes: 25, activity: "studying", customActivity: "", wakeLock: false, cabinSound: false, cabinVolume: 0.6, cabinMode: "jet", lockNotice: false, installDismissed: false, theme: "system", showLockOptions: false, windowView: true, dailyGoalMinutes: 50, speedMode: "express", autoBreak: false, seatPref: "window", penName: "", passportCover: "burgundy", noticeAsked: false, recapSeen: "" },
  plan: null,
  ledger: [],
  cancelled: [],
  active: null,
  pendingArrivals: [],
  notice: null,
  undo: null,
  draftNote: "",
  noteReview: null,
  inbox: [],
  replyTo: null,
  pals: [],
  gate: null,
  backup: { savedAt: 0, sessions: 0, snoozedAt: 0 },
});

const BACKUP_EVERY = 15;
const BACKUP_SNOOZE_MS = 14 * 86_400_000;

/** Records live on this device only, so remind the user once there is a real amount to lose. */
export function backupDue(s: AppState, now: number): boolean {
  return !s.active && s.ledger.length - Math.min(s.backup.sessions, s.ledger.length) >= BACKUP_EVERY && now - s.backup.snoozedAt >= BACKUP_SNOOZE_MS;
}

/** How long "Undo" stays available after cancelling a session. */
export const UNDO_MS = 8_000;

export type Action =
  | { type: "choose-departure"; departureId: string }
  | { type: "set-destination"; cityId: string; now?: number }
  | { type: "extend-destination"; cityId: string; now?: number }
  | { type: "start"; id: string; minutes: number; activity: ActivityId; kind?: SessionKind; customActivity?: string; note?: string; now: number }
  | { type: "gate"; gate: Gate }
  | { type: "leave-gate" }
  | { type: "board"; id: string; now: number }
  | { type: "note-result"; sessionId: string; done: boolean }
  | { type: "log"; sessionId: string; text: string }
  | { type: "card-style"; sessionId: string; style: CardStyle }
  | { type: "keep-mail"; mail: Mail; now: number }
  | { type: "drop-mail"; id: string }
  | { type: "reply-to"; name: string | null }
  | { type: "write-to"; name: string }
  | { type: "sent-to"; name: string }
  | { type: "backup-saved"; now: number }
  | { type: "backup-snooze"; now: number }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number }
  | { type: "finish"; now: number }
  | { type: "cancel"; now: number }
  | { type: "undo-cancel"; now: number }
  | { type: "reconcile"; now: number }
  | { type: "ack-arrival"; cityId: string }
  | { type: "dismiss-notice" }
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "reset" }
  | { type: "import"; state: AppState };

/**
 * Focus time left until the plane reaches the final planned stop (undefined when there is no flight
 * to fly). A focus session never runs past it: the timer ends as the plane lands, so the boarding
 * pass, the distance and the clock always agree.
 */
export function flightLeftMs(state: AppState): number | undefined {
  if (!state.plan) return undefined;
  const journey = computeJourney(state.plan, state.ledger);
  const pace = paceOf(state.settings.speedMode);
  const km = pace === "real" ? journey.currentLeg?.remainingKm ?? 0 : routeRemainingKm(state.plan, journey);
  const rate = currentRate(journey, pace);
  // never shorter than the minimum recorded session, or a sub-minute hop (Osaka → Kyoto) could never land
  return km > 0 ? Math.max(MIN_RECORD_MS, (km / rate) * 60_000) : undefined;
}

/** The session length a start button should promise: the chosen minutes, or less if the flight lands sooner. */
export function plannedSessionMs(state: AppState, minutes: number): { ms: number; capped: boolean } {
  const left = flightLeftMs(state);
  const ms = minutes * 60_000;
  if (left === undefined || left >= ms) return { ms, capped: false };
  const capped = Math.max(1000, Math.ceil(left / 1000) * 1000);
  return { ms: capped, capped: true };
}

function finishActive(state: AppState, now: number, auto: boolean): AppState {
  if (!state.active) return state;
  const { record, whileAway } = complete(state.active, now);
  if (!record) {
    // breaks are never recorded, but when one ends on its own we say so
    const breakOver = auto && state.active.kind === "break" ? ({ kind: "break-over" } as const) : state.notice;
    return { ...state, active: null, notice: breakOver };
  }
  const before = state.plan ? computeJourney(state.plan, state.ledger).arrivals.length : 0;
  const ledger = addSession(state.ledger, record);
  const after = state.plan ? computeJourney(state.plan, ledger).arrivals : [];
  const fresh = after.slice(before).map((a) => a.cityId);
  const nextBreak = auto && !whileAway && state.settings.autoBreak
    ? startSession({
        id: `${record.id}-brk`,
        kind: "break",
        activity: state.active.activity,
        minutes: 5,
        kmPerMinute: record.kmPerMinute,
        now,
      })
    : null;
  return {
    ...state,
    active: nextBreak,
    ledger,
    pendingArrivals: [...state.pendingArrivals, ...fresh],
    noteReview: record.note && ledger.length > state.ledger.length ? record.id : state.noteReview,
    notice: auto && whileAway ? { kind: "completed-while-away", minutes: Math.round(record.focusedMs / 60000) } : state.notice,
  };
}

export function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "choose-departure":
      // changing the starting point is only allowed before the first flight
      if (state.ledger.length > 0) return state;
      return { ...state, plan: { departureId: action.departureId, stops: [] } };
    case "set-destination": {
      if (!state.plan || state.active) return state; // don't re-plan mid-flight
      const journey = computeJourney(state.plan, state.ledger);
      return { ...state, plan: rerouteTo(state.plan, journey, action.cityId, action.now ?? Date.now()) };
    }
    case "extend-destination": {
      if (!state.plan || state.active) return state;
      return { ...state, plan: extendRouteTo(state.plan, action.cityId, action.now ?? Date.now()) };
    }
    case "start":
      if (state.active) return state;
      return {
        ...state,
        active: startSession({
          id: action.id, kind: action.kind, activity: action.activity, customActivity: action.customActivity,
          minutes: action.minutes, kmPerMinute: currentRate(state.plan && computeJourney(state.plan, state.ledger), paceOf(state.settings.speedMode)), now: action.now,
          maxMs: (action.kind ?? "focus") === "focus" ? flightLeftMs(state) : undefined,
          note: (action.kind ?? "focus") === "focus" ? action.note : undefined,
        }),
        draftNote: (action.kind ?? "focus") === "focus" ? "" : state.draftNote,
        noteReview: (action.kind ?? "focus") === "focus" ? null : state.noteReview,
        notice: null,
        undo: null,
        gate: (action.kind ?? "focus") === "focus" ? null : state.gate,
      };
    case "gate":
      return state.active?.kind === "focus" ? state : { ...state, gate: action.gate };
    case "leave-gate":
      return { ...state, gate: null };
    case "board": {
      const g = state.gate;
      if (!g || g.landAt - action.now < MIN_JOIN_MS || state.active?.kind === "focus") return { ...state, gate: null };
      const b = boardingFor(state, g, action.now, g.host);
      const s = reduce({ ...state, plan: b.plan, active: null }, { type: "start", id: action.id, minutes: Math.ceil(b.ms / 60_000), activity: state.settings.activity, customActivity: state.settings.customActivity || undefined, note: g.note, now: action.now });
      return {
        ...s,
        active: s.active && { ...s.active, plannedMs: b.ms, kmPerMinute: b.kmPerMinute, together: { name: g.host ? "" : g.name, same: b.same } },
        // the postcard at the end is for the friend who asked, unless it was already meant for someone
        replyTo: state.replyTo ?? (!g.host && g.name ? { name: g.name, write: true } : null),
      };
    }
    case "pause":
      return state.active ? { ...state, active: pause(state.active, action.now) } : state;
    case "resume":
      return state.active ? { ...state, active: resume(state.active, action.now) } : state;
    case "finish":
      return finishActive(state, action.now, false);
    case "cancel": {
      if (!state.active) return state;
      const { focusedMs } = complete(state.active, action.now);
      return {
        ...state,
        active: null,
        cancelled: [...state.cancelled, { id: state.active.id, cancelledAt: action.now, focusedMs }].slice(-200),
        undo: { session: state.active, cancelledAt: action.now },
      };
    }
    case "undo-cancel": {
      const u = state.undo;
      if (!u || state.active || action.now - u.cancelledAt > UNDO_MS) return { ...state, undo: null };
      // the seconds spent "cancelled" count as a pause, so no focus time is invented
      const wasRunning = u.session.pausedAt === null;
      const paused = wasRunning ? { ...u.session, pausedAt: u.cancelledAt } : u.session;
      return {
        ...state,
        active: wasRunning ? resume(paused, action.now) : paused,
        cancelled: state.cancelled.filter((c) => c.id !== u.session.id),
        undo: null,
      };
    }
    case "reconcile": {
      const a = state.active;
      if (!a || a.pausedAt !== null) return state;
      return a.startedAt + a.pausedTotalMs + a.plannedMs <= action.now ? finishActive(state, action.now, true) : state;
    }
    case "ack-arrival":
    {
      const i = state.pendingArrivals.indexOf(action.cityId);
      return i < 0 ? state : { ...state, pendingArrivals: [...state.pendingArrivals.slice(0, i), ...state.pendingArrivals.slice(i + 1)] };
    }
    case "dismiss-notice":
      return { ...state, notice: null };
    case "settings":
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case "note-result": {
      const s = state.ledger.find((x) => x.id === action.sessionId);
      return {
        ...state,
        ledger: state.ledger.map((x) => (x.id === action.sessionId ? { ...x, noteDone: action.done } : x)),
        noteReview: null,
        // not done yet: offer the same to-do on the next flight
        draftNote: !action.done && s?.note ? s.note : state.draftNote,
      };
    }
    case "log":
      return { ...state, ledger: state.ledger.map((x) => (x.id === action.sessionId ? { ...x, log: [...action.text].slice(0, LOG_MAX).join("") } : x)) };
    case "card-style":
      return { ...state, ledger: state.ledger.map((x) => (x.id === action.sessionId ? { ...x, cardStyle: action.style } : x)) };
    case "keep-mail": {
      const id = mailId(action.mail);
      if (state.inbox.some((m) => m.id === id)) return state;
      // sorted, so a removal that is undone puts the card back where it was
      const inbox = [{ ...action.mail, id, receivedAt: action.now }, ...state.inbox].sort((a, b) => b.receivedAt - a.receivedAt).slice(0, INBOX_MAX);
      return { ...state, inbox };
    }
    case "drop-mail":
      return { ...state, inbox: state.inbox.filter((m) => m.id !== action.id) };
    case "reply-to":
      return { ...state, replyTo: action.name === null ? null : { name: cleanLine(action.name, MAIL_NAME_MAX) } };
    case "write-to": {
      const name = cleanLine(action.name, MAIL_NAME_MAX);
      return { ...state, replyTo: name ? { name, write: true } : null };
    }
    case "sent-to": {
      const name = cleanLine(action.name, MAIL_NAME_MAX);
      return { ...state, replyTo: null, pals: name ? [name, ...state.pals.filter((p) => p !== name)].slice(0, 5) : state.pals };
    }
    case "backup-saved":
      return { ...state, backup: { savedAt: action.now, sessions: state.ledger.length, snoozedAt: state.backup.snoozedAt } };
    case "backup-snooze":
      return { ...state, backup: { ...state.backup, snoozedAt: action.now } };
    case "reset":
      return { ...initialState(), settings: state.settings };
    case "import":
      // a restored log never resumes a session from another device; this device keeps its own look
      return { ...action.state, active: null, gate: null, undo: null, notice: null, noteReview: null, settings: { ...action.state.settings, theme: state.settings.theme, locale: state.settings.locale } };
    default:
      return state;
  }
}

/** Read a backup file the user picked. Returns null unless it is a well-formed POSTMIN (or older WANDERMIN / AIRMIND) backup. */
export function parseBackup(raw: string): AppState | null {
  try {
    const data = JSON.parse(raw) as Partial<AppState>;
    const okLedger = Array.isArray(data.ledger) && data.ledger.every((s) => s && typeof s.id === "string" && Number.isFinite(s.completedAt) && Number.isFinite(s.focusedMs) && Number.isFinite(s.kmPerMinute));
    // a backup must only name cities this version knows; anything else is refused, not half-imported
    const okPlan = data.plan === null || (!!data.plan && typeof data.plan.departureId === "string" && KNOWN_CITIES.has(data.plan.departureId)
      && Array.isArray(data.plan.stops) && data.plan.stops.every((id) => KNOWN_CITIES.has(id)));
    if (data.version !== STATE_VERSION || !okLedger || !okPlan) return null;
    return parseState(raw);
  } catch {
    return null;
  }
}

const KNOWN_CITIES = new Set(CITIES.map((c) => c.id));
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/**
 * Make a loaded state safe to render: cities that no longer exist (a renamed or removed city, or a
 * hand-edited file) would otherwise crash every screen. The route is cut before the first unknown
 * city, malformed records are dropped. `lost` tells whether anything had to go.
 */
function sanitize(s: AppState): { state: AppState; lost: boolean } {
  let lost = false;
  let plan = s.plan;
  if (plan && (typeof plan.departureId !== "string" || !KNOWN_CITIES.has(plan.departureId) || !Array.isArray(plan.stops))) {
    return { state: { ...initialState(), settings: s.settings }, lost: true };
  }
  if (plan) {
    const { departureId, stops } = plan;
    const cut = stops.findIndex((id, i) => !KNOWN_CITIES.has(id) || !hasLeg(i ? stops[i - 1]! : departureId, id));
    if (cut >= 0) {
      lost = true;
      plan = { ...plan, stops: plan.stops.slice(0, cut), ...(Array.isArray(plan.addedAt) ? { addedAt: plan.addedAt.slice(0, cut) } : {}) };
    }
  }
  const ledger = s.ledger.filter((e) => e && typeof e.id === "string" && finite(e.completedAt) && finite(e.focusedMs) && finite(e.kmPerMinute))
    .map((e) => (e.log === undefined || typeof e.log === "string" ? e : { ...e, log: undefined }))
    .map((e) => (e.cardStyle === undefined || isCardStyle(e.cardStyle) ? e : { ...e, cardStyle: undefined }));
  if (ledger.length !== s.ledger.length) lost = true;
  const inbox = (Array.isArray(s.inbox) ? s.inbox : []).flatMap((m) => {
    const mail = checkMail(m);
    return mail ? [{ ...mail, id: mailId(mail), receivedAt: finite(m.receivedAt) ? m.receivedAt : mail.arrivedAt }] : [];
  }).slice(0, INBOX_MAX);
  const replyTo = s.replyTo && typeof s.replyTo.name === "string" ? { name: cleanLine(s.replyTo.name, MAIL_NAME_MAX), ...(s.replyTo.write === true ? { write: true } : {}) } : null;
  const pals = (Array.isArray(s.pals) ? s.pals : []).map((p) => cleanLine(p, MAIL_NAME_MAX)).filter(Boolean).slice(0, 5);
  const flight = checkFlight(s.gate);
  const gate = flight && s.gate ? { ...flight, host: s.gate.host === true, ...(typeof s.gate.note === "string" ? { note: s.gate.note.slice(0, 80) } : {}) } : null;
  const num = (n: unknown) => (finite(n) && n > 0 ? n : 0);
  const backup = { savedAt: num(s.backup?.savedAt), sessions: num(s.backup?.sessions), snoozedAt: num(s.backup?.snoozedAt) };
  const penName = cleanLine(s.settings?.penName, MAIL_NAME_MAX);
  const a = s.active;
  const active = a && finite(a.startedAt) && finite(a.plannedMs) && finite(a.pausedTotalMs) && finite(a.kmPerMinute) ? a : null;
  if (a && !active) lost = true;
  const pendingArrivals = Array.isArray(s.pendingArrivals) ? s.pendingArrivals.filter((id) => KNOWN_CITIES.has(id)) : [];
  const cabinVolume = finite(s.settings?.cabinVolume) ? Math.max(0.1, Math.min(1, s.settings.cabinVolume)) : 0.6;
  const cabinMode: CabinMode = s.settings?.cabinMode === "night" || s.settings?.cabinMode === "rain" ? s.settings.cabinMode : "jet";
  const dailyGoalMinutes = finite(s.settings?.dailyGoalMinutes) ? Math.max(10, Math.min(300, Math.round(s.settings.dailyGoalMinutes))) : 50;
  const speedMode: SpeedMode = s.settings?.speedMode === "real" ? "real" : "express";
  const customActivity = typeof s.settings?.customActivity === "string" ? s.settings.customActivity.trim().slice(0, 30) : "";
  const autoBreak = Boolean(s.settings?.autoBreak);
  const seatPref = s.settings?.seatPref === "crew" ? "crew" : "window";
  const passportCover = isCover(s.settings?.passportCover) ? s.settings.passportCover : "burgundy";
  return { state: { ...s, settings: { ...s.settings, cabinVolume, cabinMode, dailyGoalMinutes, speedMode, customActivity, autoBreak, seatPref, penName, passportCover, noticeAsked: s.settings?.noticeAsked === true, recapSeen: typeof s.settings?.recapSeen === "string" ? s.settings.recapSeen.slice(0, 10) : "" }, plan, ledger, active, pendingArrivals, inbox, replyTo, pals, gate, backup, cancelled: Array.isArray(s.cancelled) ? s.cancelled : [] }, lost };
}

/**
 * Validate a stored document; anything unreadable falls back to a fresh (or trimmed) state rather
 * than crashing. `lost` is true when saved data could not be used as it was, so the caller can keep
 * the original aside instead of silently overwriting it.
 */
export function readState(raw: string | null): { state: AppState; lost: boolean } {
  if (!raw) return { state: initialState(), lost: false };
  try {
    const data = JSON.parse(raw) as Partial<AppState>;
    if (data.version !== STATE_VERSION || !Array.isArray(data.ledger)) return { state: initialState(), lost: true };
    const base = initialState();
    return sanitize({ ...base, ...data, undo: data.undo ?? null, notice: data.notice ?? null, settings: { ...base.settings, ...data.settings } } as AppState);
  } catch {
    return { state: initialState(), lost: true };
  }
}

export const parseState = (raw: string | null): AppState => readState(raw).state;
