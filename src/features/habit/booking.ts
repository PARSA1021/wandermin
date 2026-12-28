/**
 * Booking the next flight in the phone's own calendar. The app has no server to call people back, but a
 * calendar does that job already: it rings on a locked phone and its entry links straight to the timer.
 */
export type Repeat = "once" | "weekdays" | "daily";
export interface Booking { time: string; repeat: Repeat; minutes: number }

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const RULE: Record<Repeat, string> = { once: "", weekdays: "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", daily: "RRULE:FREQ=DAILY" };

/** The first time that clock time comes round again (skipping the weekend for weekday bookings). */
export function firstDeparture(b: Booking, now: number): Date {
  const [h = 21, m = 0] = b.time.split(":").map(Number), n = new Date(now);
  const d = new Date(n.getFullYear(), n.getMonth(), n.getDate(), h, m);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  while (b.repeat === "weekdays" && (d.getDay() === 0 || d.getDay() === 6)) d.setDate(d.getDate() + 1);
  return d;
}

const esc = (s: string) => s.replace(/([\\,;])/g, "\\$1").replace(/\r?\n/g, "\\n");

export function bookingIcs(b: Booking, o: { title: string; url: string; now: number }): string {
  const start = firstDeparture(b, o.now), end = new Date(start.getTime() + b.minutes * 60_000);
  const utc = new Date(o.now).toISOString().replace(/[-:]|\.\d{3}/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AIRMIND//Focus flight//EN", "BEGIN:VEVENT", `UID:airmind-${o.now}@wandermin.vercel.app`, `DTSTAMP:${utc}`,
    // no zone on purpose: 21:00 stays 21:00 wherever the traveller is
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, RULE[b.repeat], `SUMMARY:${esc(o.title)}`, `DESCRIPTION:${esc(o.url)}`, `URL:${o.url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(o.title)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].filter((l, i, a) => l || i === a.length - 1).join("\r\n");
}

export function googleCalendarUrl(b: Booking, o: { title: string; url: string; now: number; timeZone: string }): string {
  const start = firstDeparture(b, o.now), end = new Date(start.getTime() + b.minutes * 60_000);
  const q = new URLSearchParams({ action: "TEMPLATE", text: o.title, dates: `${stamp(start)}/${stamp(end)}`, ctz: o.timeZone, details: o.url });
  if (RULE[b.repeat]) q.set("recur", RULE[b.repeat]);
  return `https://calendar.google.com/calendar/render?${q}`;
}
