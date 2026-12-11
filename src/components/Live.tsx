import { useEffect, useRef, useState } from "react";
import { ScanText, Timer } from "lucide-react";
import { useUi } from "../lib/store";
import { on } from "../lib/bridge";
import { useAccent, fmtClock } from "../lib/hooks";

export function Live() {
  const m = useUi((s) => s.media);
  const pomo = useUi((s) => s.pomo);
  const ocr = useUi((s) => s.ocrBusy);
  const accent = useAccent(m.art);
  const music = m.has && m.playing;

  const left = ocr ? (
    <ScanText size={16} className="pulse" color="#5eaeff" />
  ) : music ? (
    m.art ? <img className="mini-art" src={m.art} /> : <span className="mini-art ph" />
  ) : pomo.running ? (
    <Timer size={16} color="var(--orange)" strokeWidth={2.4} />
  ) : null;

  const right = ocr ? (
    <span className="live-txt">Selecciona una zona</span>
  ) : pomo.running ? (
    <span className={"live-timer" + (pomo.phase === "break" ? " brk" : "")}>{fmtClock(pomo.left)}</span>
  ) : music ? (
    <Visualizer accent={accent} />
  ) : null;

  return (
    <div className="live">
      <div className="slot">{left}</div>
      <div className="slot">{right}</div>
    </div>
  );
}

function Visualizer({ accent }: { accent: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    let last = 0;
    const off = on<number[]>("spectrum", (v) => {
      const bars = ref.current?.children;
      if (!bars) return;
      const any = v.some((x) => x > 0.02);
      if (any) last = Date.now();
      setLive(Date.now() - last < 1500);
      for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.transform = `scaleY(${0.18 + 0.82 * (v[i] ?? 0)})`;
    });
    return off;
  }, []);
  return (
    <span ref={ref} className={"bars" + (live ? " live-data" : "")} style={{ "--accent": accent } as React.CSSProperties}>
      <i /><i /><i /><i /><i />
    </span>
  );
}
