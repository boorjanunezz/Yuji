import { ScanText, Timer } from "lucide-react";
import { useUi } from "../lib/store";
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
    <span className="bars" style={{ "--accent": accent } as React.CSSProperties}>
      <i /><i /><i /><i />
    </span>
  ) : null;

  return (
    <div className="live">
      <div className="slot">{left}</div>
      <div className="slot">{right}</div>
    </div>
  );
}
