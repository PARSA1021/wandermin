"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { formatClock, remainingMs } from "@/features/focus/timer";
import { computeFlightStats, getRank } from "@/features/travel/rewards";
import type { MessageKey } from "@/i18n";
import { secondPhase, useNow } from "./hooks";
import { UndoToast } from "./UndoToast";
import { buzz } from "./session";
import { secretTap } from "./PaperPlanes";
import { SlidingIndicator } from "./SlidingIndicator";
import { getCity } from "@/data";

const NAV: { href: string; key: MessageKey; icon: ReactNode }[] = [
  { href: "/", key: "nav.home", icon: <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /> },
  { href: "/map", key: "nav.map", icon: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" /></> },
  { href: "/journal", key: "nav.journal", icon: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h11" /></> },
  { href: "/profile", key: "nav.profile", icon: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></> },
];

const tabOf = (path: string) => NAV.findIndex((n) => (n.href === "/" ? path === "/" || path.startsWith("/focus") : path.startsWith(n.href)));

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

/** Small live timer shown outside the focus screen while a session runs. */
function SessionChip() {
  const { state } = useApp();
  const { t } = useI18n();
  const active = state.active;
  const now = useNow(1000, !!active && !active.pausedAt, secondPhase(active));
  if (!active) return null;
  return (
    <Link href="/focus" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-paper tabular shadow-sm">
      <span className={`h-2 w-2 rounded-full ${active.pausedAt ? "bg-paper-deep" : "bg-[#7fd18f]"}`} />
      {formatClock(remainingMs(active, now))}
      <span className="sr-only">{active.pausedAt ? t("focus.paused") : t("nav.focus")}</span>
    </Link>
  );
}

/** Compact progress card in the desktop sidebar so momentum stays visible. */
function SidebarProgress() {
  const { state, journey, timeZone } = useApp();
  const { t } = useI18n();
  const now = useNow(60_000, !!state.plan);
  if (!state.plan || !journey) return null;
  const stats = computeFlightStats(state.ledger, journey, state.plan.departureId, state.settings.dailyGoalMinutes, now, timeZone);
  const rank = getRank(journey.arrivals.length);
  return (
    <Link href="/journal" className="hidden rounded-2xl border border-line bg-paper/70 p-3 text-xs transition-colors hover:border-ink lg:block">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-ink">{t(`rewards.rank.${rank.current.id}` as MessageKey)}</span>
        {stats.currentStreak > 0 && (
          <span className="rounded-full bg-accent/15 px-2 py-0.5 font-bold text-accent tabular">
            {t("rewards.streakShort", { days: stats.currentStreak })}
          </span>
        )}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-deep">
        <div className={`h-full rounded-full transition-[width] ${stats.dailyGoalMet ? "bg-ok" : "bg-accent"}`} style={{ width: `${Math.max(4, stats.dailyProgress * 100)}%` }} />
      </div>
      <p className="mt-1.5 flex justify-between text-xs text-ink-soft tabular">
        <span>{t("rewards.dailyGoalLabel")}</span>
        <span>{Math.round(stats.todayMinutes)}/{stats.dailyGoalMinutes}m</span>
      </p>
    </Link>
  );
}

/** Remaining time in the browser tab title while a session runs (useful on desktop). */
function TabTitle() {
  const { state, journey } = useApp();
  const { t, name } = useI18n();
  const active = state.active;
  const now = useNow(1000, !!active && !active.pausedAt, secondPhase(active));
  useEffect(() => {
    if (!active) { document.title = "AIRMIND"; return; }
    const where = active.kind === "break" ? t(state.settings.seatPref === "crew" ? "crew.rest" : "focus.onBreak") : journey?.currentLeg ? `→ ${name(getCity(journey.currentLeg.toId).name)}` : "";
    document.title = `${active.pausedAt ? "⏸ " : ""}${formatClock(remainingMs(active, now))} ${where} · AIRMIND`;
  });
  useEffect(() => () => { document.title = "AIRMIND"; }, []);
  return null;
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state } = useApp();
  const { t } = useI18n();
  const lastTab = useRef<{ tab: number; dir?: "left" | "right" }>({ tab: tabOf(pathname) });
  const immersive = (pathname === "/focus" && !!state.active) || (!state.plan && !pathname.startsWith("/profile"));

  // nothing to navigate yet: a newcomer sees the first screen and nothing else, on every device
  const welcome = !state.plan && !state.gate && !pathname.startsWith("/profile");

  useEffect(() => {
    document.documentElement.dataset.motion = state.settings.reduceMotion ? "reduce" : "full";
  }, [state.settings.reduceMotion]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const theme = state.settings.theme;
      document.documentElement.dataset.theme = theme === "dark" || (theme === "system" && mq.matches) ? "dark" : "light";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [state.settings.theme]);

  // crew mode wears a uniform: navy and gold instead of postbox red
  useEffect(() => { document.documentElement.toggleAttribute("data-crew", state.settings.seatPref === "crew"); }, [state.settings.seatPref]);

  // a postcard or an invitation opens on its own: just the card, no app chrome around it
  if (/^\/(card|fly)\//.test(pathname)) return (
    <div className="mx-auto min-h-dvh w-full max-w-3xl pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))]">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-black tracking-[0.22em]">AIRMIND</Link>
      <main>{children}</main>
    </div>
  );

  const tab = tabOf(pathname);
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/focus") : pathname.startsWith(href));

  // move in the direction of the tab that was pressed
  const dir = lastTab.current.tab === tab ? lastTab.current.dir : tab > lastTab.current.tab ? "right" : "left";
  if (lastTab.current.tab !== tab) lastTab.current = { tab, dir };

  return (
    <div className="min-h-dvh sm:flex">
      <TabTitle />
      <UndoToast />
      {/* tablet rail / desktop sidebar */}
      <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col overflow-y-auto border-r border-line bg-card/70 pl-[env(safe-area-inset-left)] sm:w-[calc(5.5rem+env(safe-area-inset-left))] lg:w-60 ${welcome ? "" : "sm:flex"}`}>
        <div className="px-3 pb-6 pt-6 lg:px-6">
          <div onClick={secretTap} className="select-none text-center text-sm font-black tracking-[0.18em] text-ink lg:text-left lg:text-lg">
            <img src="/icons/icon-192.png" alt="AIRMIND" width={36} height={36} className="pixelated mx-auto h-9 w-9 rounded-lg lg:hidden" /><span className="hidden lg:inline">AIRMIND</span>
          </div>
        </div>
        <nav aria-label="Main" className="relative flex flex-1 flex-col gap-1 px-2 lg:px-3">
          <SlidingIndicator className="rounded-xl bg-ink" />
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined}
              className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-medium transition-colors lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm ${isActive(n.href) ? "text-paper" : "text-ink-soft hover:bg-paper-deep hover:text-ink"}`}>
              <Icon>{n.icon}</Icon>
              <span className="leading-tight">{t(n.key)}</span>
              {n.href === "/" && state.active && !pathname.startsWith("/focus") && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#7fd18f] lg:static lg:ml-auto" aria-hidden="true" />
              )}
            </Link>
          ))}
        </nav>
        <div className="hidden flex-col gap-3 p-4 lg:flex">
          <SessionChip />
          <SidebarProgress />
        </div>
      </aside>

      <div className="min-w-0 flex-1 overflow-x-clip">
        {!immersive && pathname !== "/focus" && state.active && (
          <div className="sticky top-0 z-20 flex justify-end px-4 pt-3 lg:hidden"><SessionChip /></div>
        )}
        <main key={pathname} data-dir={dir} className={`page-in mx-auto w-full max-w-5xl xl:max-w-6xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-6 sm:pt-8 sm:pr-[max(1.5rem,env(safe-area-inset-right))] lg:px-10 short:pt-3 ${immersive ? "pb-[max(2rem,env(safe-area-inset-bottom))]" : "pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pb-[max(2.5rem,env(safe-area-inset-bottom))]"}`}>{children}</main>
      </div>

      {/* phone bottom tabs (clean 4-tab layout) */}
      {!immersive && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:hidden">
          <ul className="relative grid grid-cols-4">
            <SlidingIndicator className="rounded-full bg-accent/15" />
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={isActive(n.href) ? "page" : undefined} onClick={() => { if (!isActive(n.href)) buzz(8); }}
                  className={`tap relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium ${isActive(n.href) ? "text-accent" : "text-ink-soft"}`}>
                  <span data-slide="" className={`relative grid h-8 w-14 place-items-center rounded-full transition-transform duration-300 ${isActive(n.href) ? "scale-105" : ""}`}>
                    <Icon>{n.icon}</Icon>
                    {n.href === "/" && state.active && (
                      <span className="absolute right-2.5 top-1 h-2 w-2 rounded-full bg-ok ring-2 ring-card" aria-hidden="true" />
                    )}
                  </span>
                  <span className={`max-w-full truncate px-1 ${isActive(n.href) ? "font-bold" : ""}`}>{t(n.key)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
