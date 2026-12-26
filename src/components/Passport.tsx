"use client";
import { useId } from "react";
import { COUNTRIES, getCity, getCountry } from "@/data";
import { useApp } from "@/store/AppProvider";
import { useI18n } from "@/i18n/react";
import { PLANE_BITS } from "./Takeoff";
import { localDate } from "@/features/travel/localTime";
import { COVERS, COVER_IDS, type CoverId } from "@/features/passport/covers";
import { buzz } from "./session";
import { mrzLines, passportNumber } from "@/features/passport/mrz";

const INKS = ["#c8322a", "#2f5fa8", "#2f7a52", "#7a4ab0", "#b8642a", "#283152", "#b03a66"];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export interface StampInfo { code: string; label: string; date: string; kind: "departure" | "arrival" }

/**
 * An ink passport stamp drawn in SVG: shape, ink colour and tilt come from the country code, so a
 * country always gets the same stamp; a turbulence filter gives the slightly uneven, inked edge.
 */
export function Stamp({ info, size = 112 }: { info: StampInfo; size?: number }) {
  const h = hash(info.code);
  const ink = INKS[h % INKS.length]!;
  const shape = h % 3;
  const tilt = ((h >> 3) % 17) - 8;
  const fid = `ink-${useId().replace(/:/g, "")}`;
  const plane = PLANE_BITS.flatMap((row, y) => [...row].map((b, x) => (b === "#" ? <rect key={`${x}-${y}`} x={44 + x * 1.6} y={78 + y * 1.6} width="1.6" height="1.6" /> : null)));
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${info.label} ${info.kind} ${info.date}`} style={{ transform: `rotate(${tilt}deg)` }}>
      <defs>
        <filter id={fid}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={h % 50} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feComposite in="d" in2="n" operator="arithmetic" k1="0" k2="1" k3="-0.18" k4="0.08" />
        </filter>
      </defs>
      <g filter={`url(#${fid})`} fill="none" stroke={ink} opacity="0.9">
        {shape === 0 && <><circle cx="60" cy="60" r="55" strokeWidth="4" /><circle cx="60" cy="60" r="47" strokeWidth="1.6" /></>}
        {shape === 1 && <><rect x="6" y="14" width="108" height="92" rx="10" strokeWidth="4" /><rect x="13" y="21" width="94" height="78" rx="6" strokeWidth="1.6" /></>}
        {shape === 2 && <><polygon points="60,5 113,32 113,88 60,115 7,88 7,32" strokeWidth="4" strokeLinejoin="round" /><polygon points="60,13 106,36 106,84 60,107 14,84 14,36" strokeWidth="1.6" strokeLinejoin="round" /></>}
        <g fill={ink} stroke="none" fontFamily="ui-monospace, Menlo, monospace" textAnchor="middle">
          <text x="60" y="38" fontSize={info.label.length > 10 ? 8 : 10} fontWeight="700" letterSpacing="1">{info.label}</text>
          <text x="60" y="67" fontSize="30" fontWeight="900" letterSpacing="2">{info.code}</text>
          <text x="60" y="76" fontSize="7" fontWeight="700" letterSpacing="1.5">{info.kind === "departure" ? "DEPARTURE" : "ARRIVAL"}</text>
          <g>{plane}</g>
          <text x="60" y="102" fontSize="9" fontWeight="700">{info.date}</text>
        </g>
      </g>
    </svg>
  );
}

/** A stamp is dated in the local time of the place it was stamped (or the traveller's own, without one). */
export const fmtDate = (t: number, timeZone?: string) => { if (timeZone) return localDate(t, timeZone); const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };

/** Stamps in the order they were earned: the departure country first, then each new country reached. */
export function useStamps(): StampInfo[] {
  const { state, journey } = useApp();
  if (!state.plan || !journey) return [];
  const out: StampInfo[] = [];
  const seen = new Set<string>();
  const home = getCountry(getCity(state.plan.departureId).countryCode);
  const firstFlight = state.ledger.length ? Math.min(...state.ledger.map((s) => s.startedAt ?? s.completedAt)) : null;
  if (firstFlight !== null) { out.push({ code: home.code, label: home.postcardLabel, date: fmtDate(firstFlight, getCity(state.plan.departureId).tz), kind: "departure" }); seen.add(home.code); }
  for (const a of journey.arrivals) {
    const c = getCountry(getCity(a.cityId).countryCode);
    if (seen.has(c.code)) continue;
    seen.add(c.code);
    out.push({ code: c.code, label: c.postcardLabel, date: fmtDate(a.arrivedAt, getCity(a.cityId).tz), kind: "arrival" });
  }
  return out;
}

const PER_PAGE = 6;

/** Fine interlaced wave lines, like the security print on a passport page (purely decorative). */
function Guilloche({ id, color }: { id: string; color: string }) {
  const paths = Array.from({ length: 14 }, (_, i) => {
    const amp = 6 + (i % 4) * 3, phase = i * 0.45, y0 = 8 + i * 9;
    const d = Array.from({ length: 61 }, (_, k) => { const x = k * 10; const y = y0 + Math.sin(x / 38 + phase) * amp + Math.sin(x / 13 + phase * 2) * 1.6; return `${k ? "L" : "M"}${x} ${y.toFixed(1)}`; }).join(" ");
    return <path key={i} d={d} />;
  });
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 600 140">
      <defs><pattern id={id} width="600" height="140" patternUnits="userSpaceOnUse"><g fill="none" stroke={color} strokeWidth="0.6" opacity="0.5">{paths}</g></pattern></defs>
      <rect width="600" height="140" fill={`url(#${id})`} />
    </svg>
  );
}

/** The fictional AIRMIND emblem: a paper plane in a laurel-like ring of dots, stamped in gold foil. */
function Emblem({ size = 44, color = "#e3c27a" }: { size?: number; color?: string }) {
  const dots = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return <circle key={i} cx={30 + Math.cos(a) * 25} cy={30 + Math.sin(a) * 25} r={i % 2 ? 1.1 : 1.7} />; });
  const plane = PLANE_BITS.flatMap((row, y) => [...row].map((b, x) => (b === "#" ? <rect key={`${x}-${y}`} x={17 + x * 2.2} y={22 + y * 2.2} width="2.2" height="2.2" /> : null)));
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" fill={color}>
      {dots}
      <circle cx="30" cy="30" r="19" fill="none" stroke={color} strokeWidth="1.4" />
      {plane}
    </svg>
  );
}

/** A pixel "portrait" for the photo box: a symmetric pattern drawn from the traveller's seed, never a face. */
function PixelPortrait({ seed, ghost = false }: { seed: string; ghost?: boolean }) {
  const h = hash(seed);
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    if (((h >>> ((y * 4 + x) % 31)) & 1) === 0) continue;
    cells.push(<rect key={`${x}-${y}`} x={x + 1} y={y + 1} width="1" height="1" />, <rect key={`m${x}-${y}`} x={8 - x} y={y + 1} width="1" height="1" />);
  }
  const ink = INKS[h % INKS.length]!;
  return (
    <svg viewBox="0 0 10 10" className="h-full w-full" shapeRendering="crispEdges" aria-hidden="true" style={ghost ? { opacity: 0.22, filter: "grayscale(1)" } : undefined}>
      <rect width="10" height="10" fill={ghost ? "transparent" : "#e9eef2"} />
      <g fill={ghost ? "#283152" : ink}>{cells}</g>
    </svg>
  );
}

function Field({ ko, en, value, mono = false }: { ko: string; en: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[9px] leading-tight text-[#5d6478]">{ko === en ? en : `${ko} / ${en}`}</p>
      <p className={`truncate text-[13px] font-bold leading-snug text-[#1d2236] ${mono ? "font-mono tracking-wider" : ""}`}>{value}</p>
    </div>
  );
}

/** Small closed passports to choose from, each in the colour it will turn the real one. */
function CoverPicker({ value, onPick }: { value: CoverId; onPick: (id: CoverId) => void }) {
  const { t } = useI18n();
  return (
    <div className="mt-1 rounded-2xl bg-black/20 px-3 py-3" data-covers="">
      <p className="text-xs font-bold" id="cover-label">{t("passport.cover")}</p>
      <div role="radiogroup" aria-labelledby="cover-label" className="mt-2 grid grid-cols-6 gap-2 sm:max-w-md">
        {COVER_IDS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} aria-label={t(`passport.covers.${id}`)} data-cover={id} onClick={() => onPick(id)}
            className={`tap flex aspect-[88/125] min-w-0 flex-col items-center justify-center gap-1 rounded-[5px] border shadow-md ${value === id ? "border-white ring-2 ring-white" : "border-white/25"}`} style={{ background: COVERS[id].cover, color: COVERS[id].foil }}>
            <Emblem size={24} color={COVERS[id].foil} />
            <span className="text-[6px] font-black tracking-[0.12em]" aria-hidden="true">PASSPORT</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs opacity-90" role="status"><b>{t(`passport.covers.${value}`)}</b> · {t(`passport.coverNote.${value}`)}</p>
    </div>
  );
}

const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * The passport, laid out like a real one but plainly a keepsake: a burgundy cover band with a gold-foil
 * emblem, a data page (pixel portrait, bilingual fields, security waves, machine-readable lines) and
 * numbered visa pages that fill up with stamps. Issuer "AIRMIND" is fictional; no real state or identity.
 */
export function Passport() {
  const { t, name, fmt } = useI18n();
  const { state, dispatch } = useApp();
  const cover = COVERS[state.settings.passportCover];
  const stamps = useStamps();
  const gid = `g-${useId().replace(/:/g, "")}`;
  const crew = state.settings.seatPref === "crew";
  const first = state.ledger.length ? Math.min(...state.ledger.map((s) => s.startedAt ?? s.completedAt)) : null;
  const departure = state.plan ? getCity(state.plan.departureId) : null;
  const seed = `${state.plan?.departureId ?? "x"}|${first ?? 0}`;
  const number = passportNumber(seed);
  const issued = first !== null ? isoDay(first) : null;
  const expires = first !== null ? isoDay(first + 3652 * 86_400_000) : null;
  const holder = state.settings.penName.trim() || t("passport.holderDefault");
  const [l1, l2] = mrzLines({ penName: state.settings.penName, number, issued: issued ?? "2026-01-01", expires: expires ?? "2036-01-01", crew });
  const hours = Math.round(state.ledger.reduce((m, s) => m + s.focusedMs, 0) / 360_000) / 10;
  const pages = Array.from({ length: Math.max(1, Math.ceil(stamps.length / PER_PAGE)) }, (_, i) => stamps.slice(i * PER_PAGE, (i + 1) * PER_PAGE));
  const dot = (d: string | null) => (d ? d.replace(/-/g, ".") : "—");

  return (
    <section aria-labelledby="passport-title" className="overflow-hidden rounded-3xl border border-black/20 shadow-sm transition-colors duration-300" style={{ background: cover.cover, color: cover.foil }} data-passport={state.settings.passportCover}>
      {/* cover band */}
      <div className="flex items-center gap-3 px-5 py-4">
        <Emblem color={cover.foil} />
        <div className="min-w-0 flex-1">
          <h2 id="passport-title" className="text-[15px] font-black tracking-[0.32em]">AIRMIND · {t("passport.title")}</h2>
          <p className="text-[10px] font-bold tracking-[0.28em] opacity-80">PASSPORT · 여권 · 旅券</p>
        </div>
        <span className="rounded-full border border-current/50 px-2.5 py-0.5 text-xs font-bold tabular" aria-label={t("passport.stampsCount", { n: stamps.length, total: COUNTRIES.length })}>{stamps.length}/{COUNTRIES.length}</span>
      </div>

      <div className="flex flex-col gap-2 px-2 pb-2 sm:px-3 sm:pb-3">
        {/* data page */}
        <div className="relative overflow-hidden rounded-2xl bg-[#f3efe2]" data-passport-data="">
          <Guilloche id={gid} color={cover.wave} />
          <div className="relative px-4 pt-3 pb-2 sm:px-5">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#283152]/15 pb-1.5">
              <p className="text-[10px] font-black tracking-[0.2em] text-[#283152]">AIRMIND TRAVEL PASSPORT</p>
              <p className="text-[9px] font-bold tracking-widest text-[#8a2a3a]">{t("passport.notDocument")}</p>
            </div>
            <div className="mt-2.5 flex gap-3 sm:gap-4">
              <div className="flex shrink-0 flex-col items-center gap-1">
                <div className="h-[6.5rem] w-[5.2rem] overflow-hidden rounded-md border border-[#283152]/25 sm:h-[7.5rem] sm:w-[6rem]"><PixelPortrait seed={seed} /></div>
                <p className="max-w-[6rem] truncate text-[10px] italic text-[#283152]/80" aria-hidden="true">{holder}</p>
              </div>
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3">
                <Field ko={t("passport.type")} en="Type" value={crew ? "PC" : "P"} mono />
                <Field ko={t("passport.issuer")} en="Issuer" value="AMD" mono />
                <Field ko={t("passport.number")} en="Passport No." value={number} mono />
                <div className="col-span-2 sm:col-span-3"><Field ko={t("passport.holder")} en="Holder" value={holder} /></div>
                <Field ko={t("passport.home")} en="Home port" value={departure ? `${name(departure.name)} (${departure.code})` : "—"} />
                <Field ko={t("passport.issued")} en="Date of issue" value={dot(issued)} mono />
                <Field ko={t("passport.expires")} en="Date of expiry" value={dot(expires)} mono />
                <Field ko={t("passport.countries")} en="Countries" value={`${fmt(stamps.length)} / ${fmt(COUNTRIES.length)}`} />
                <Field ko={t("passport.focus")} en="Focus hours" value={`${fmt(hours)} h`} />
                <Field ko={t("passport.status")} en="Status" value={crew ? "CABIN CREW" : "TRAVELLER"} mono />
              </div>
              <div className="hidden w-12 shrink-0 self-center sm:block" aria-hidden="true"><div className="h-16 w-12"><PixelPortrait seed={seed} ghost /></div></div>
            </div>
          </div>
          <div className="relative border-t border-[#283152]/10 bg-white/55 px-3 py-2 sm:px-5" aria-label={t("passport.mrz")}>
            {/* each line is stretched to the page width, so all 44 characters always show, as on a real page */}
            <div className="flex flex-col gap-0.5" data-mrz="" data-lines={`${l1}\n${l2}`}>
              {[l1, l2].map((line, i) => (
                <svg key={i} viewBox="0 0 440 16" className="block w-full" role="presentation" aria-hidden="true">
                  <text x="0" y="13" textLength="440" lengthAdjust="spacingAndGlyphs" fontFamily="'OCR B', 'OCR-B', ui-monospace, Menlo, monospace" fontSize="14.5" fill="#1d2236">{line}</text>
                </svg>
              ))}
            </div>
          </div>
        </div>

        {/* visa pages */}
        {stamps.length === 0 ? (
          <div className="passport-visa rounded-2xl px-4 py-8 text-center text-sm text-ink-soft">{t("passport.empty")}</div>
        ) : (
          <ol className={`grid gap-2 ${pages.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {pages.map((page, pi) => (
              <li key={pi} className="passport-visa relative rounded-2xl px-3 pt-3 pb-6" aria-label={t("passport.page", { n: pi + 1 })}>
                <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-3xl font-black tracking-[0.4em] text-[#283152]/[0.05]" aria-hidden="true">VISAS · 사증</p>
                <ul className="relative grid grid-cols-3 place-items-center gap-y-1">
                  {page.map((st, i) => {
                    const k = hash(st.code);
                    return (
                      <li key={st.code} className="stamp-in" style={{ animationDelay: `${Math.min(pi * PER_PAGE + i, 8) * 60}ms`, transform: `translate(${(k % 13) - 6}px, ${((k >> 4) % 11) - 5}px)` }}>
                        <Stamp info={st} size={96} />
                      </li>
                    );
                  })}
                </ul>
                <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-ink-soft">— {pi + 1 + 2} —</span>
              </li>
            ))}
          </ol>
        )}
        <p className="pb-1 text-center text-xs opacity-85">{t("passport.left", { n: COUNTRIES.length - stamps.length })}</p>
        <CoverPicker value={state.settings.passportCover} onPick={(passportCover) => { buzz(8); dispatch({ type: "settings", patch: { passportCover } }); }} />
      </div>
    </section>
  );
}
