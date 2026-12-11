import { createContext, useContext, type ReactNode } from "react";

export const QueryCtx = createContext("");

export const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function useHit(...parts: (string | undefined)[]) {
  const q = useContext(QueryCtx);
  if (!q) return true;
  const hay = norm(parts.filter(Boolean).join(" "));
  return norm(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} className={"s-toggle" + (on ? " on" : "")} onClick={() => onChange(!on)}>
      <i />
    </button>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, wide }: { value: T; options: [T, string][]; onChange: (v: T) => void; wide?: boolean }) {
  const i = Math.max(0, options.findIndex(([v]) => v === value));
  return (
    <div className={"s-seg" + (wide ? " wide" : "")} style={{ "--n": options.length, "--i": i } as React.CSSProperties}>
      <span className="s-seg-thumb" />
      {options.map(([v, l]) => (
        <button key={String(v)} className={v === value ? "on" : ""} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Slider({ value, min, max, step, onChange, format }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div className="s-slider">
      <input type="range" min={min} max={max} step={step} value={value} style={{ "--p": `${p}%` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
      <span>{format(value)}</span>
    </div>
  );
}

export function Row({ title, desc, k, children, below }: { title: string; desc?: string; k?: string; children?: ReactNode; below?: ReactNode }) {
  if (!useHit(title, desc, k)) return null;
  return (
    <div className="s-row">
      <div className="s-row-main">
        <div className="s-row-text">
          <div className="s-row-title">{title}</div>
          {desc && <div className="s-row-desc">{desc}</div>}
        </div>
        {children}
      </div>
      {below && <div className="s-row-below">{below}</div>}
    </div>
  );
}

export function Group({ label, foot, children }: { label?: string; foot?: string; children: ReactNode }) {
  return (
    <section className="s-group">
      {label && <h3>{label}</h3>}
      <div className="s-card">{children}</div>
      {foot && <p className="s-foot">{foot}</p>}
    </section>
  );
}

export function Keys({ k }: { k: string[] }) {
  return (
    <span className="s-keys">
      {k.map((x) => (
        <kbd key={x}>{x}</kbd>
      ))}
    </span>
  );
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
