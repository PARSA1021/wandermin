/** Circular progress around the window view; a small plane rides the ring. */
export function TimerRing({ progress, paused, kind }: { progress: number; paused: boolean; kind: "focus" | "break" }) {
  const r = 46, c = 2 * Math.PI * r, p = Math.min(1, Math.max(0, progress));
  const a = (p * 360 - 90) * (Math.PI / 180);
  const color = kind === "break" ? "var(--color-ok)" : "var(--color-accent)";
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-paper-deep)" strokeWidth="3.5" />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)}
        transform="rotate(-90 50 50)" style={{ opacity: paused ? 0.45 : 1 }} />
      {kind === "focus" && (
        <g transform={`translate(${50 + r * Math.cos(a)} ${50 + r * Math.sin(a)}) rotate(${p * 360})`}>
          <circle r="4.2" fill="var(--color-card)" stroke={color} strokeWidth="1" />
          <path d="M2.6 0 L-0.9 -0.5 L-1.8 -2.2 L-2.4 -2.2 L-1.8 -0.45 L-2.6 -0.35 L-3.1 -1.1 L-3.5 -1.1 L-3.15 0 L-3.5 1.1 L-3.1 1.1 L-2.6 0.35 L-1.8 0.45 L-2.4 2.2 L-1.8 2.2 L-0.9 0.5 Z" fill="var(--color-ink)" />
        </g>
      )}
    </svg>
  );
}
