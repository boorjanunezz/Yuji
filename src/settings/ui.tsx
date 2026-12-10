import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} className={"toggle" + (on ? " on" : "")} onClick={() => onChange(!on)}>
      <i />
    </button>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, wide }: { value: T; options: [T, string][]; onChange: (v: T) => void; wide?: boolean }) {
  return (
    <div className={"seg" + (wide ? " wide" : "")}>
      {options.map(([v, l]) => (
        <button key={String(v)} className={v === value ? "on" : ""} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ label, onDec, onInc }: { label: string; onDec: () => void; onInc: () => void }) {
  return (
    <div className="stepper">
      <button onClick={onDec}>
        <Minus size={13} strokeWidth={2.6} />
      </button>
      <span>{label}</span>
      <button onClick={onInc}>
        <Plus size={13} strokeWidth={2.6} />
      </button>
    </div>
  );
}

export function Row({ title, desc, children, below }: { title: string; desc?: string; children?: ReactNode; below?: ReactNode }) {
  return (
    <div className="row">
      <div className="row-main">
        <div className="row-text">
          <div className="row-title">{title}</div>
          {desc && <div className="row-desc">{desc}</div>}
        </div>
        {children}
      </div>
      {below && <div className="row-below">{below}</div>}
    </div>
  );
}

export function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section className="group">
      {label && <h3>{label}</h3>}
      <div className="group-card">{children}</div>
    </section>
  );
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
