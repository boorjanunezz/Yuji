import { motion } from "motion/react";
import { ArrowBigUp, Bell, Check, ClipboardCheck, ScanText, Sun, SunDim, Timer, TriangleAlert, Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import type { HudEvent } from "../lib/bridge";
import type { Toast } from "../lib/store";

export function Hud({ n }: { n: HudEvent }) {
  if (n.kind === "caps")
    return (
      <div className="hud">
        <ArrowBigUp size={17} strokeWidth={2.2} fill={n.on ? "currentColor" : "none"} />
        <span className="hud-label">Bloq Mayús</span>
        <span className={"state" + (n.on ? " on" : "")}>{n.on ? "Activado" : "Desactivado"}</span>
      </div>
    );
  const pct = Math.round((n.muted ? 0 : n.value) * 100);
  const Icon = n.kind === "brightness" ? (pct < 50 ? SunDim : Sun) : pct === 0 ? VolumeX : pct < 34 ? Volume : pct < 67 ? Volume1 : Volume2;
  return (
    <div className="hud">
      <Icon size={17} strokeWidth={2.2} />
      <div className="meter">
        <motion.div className="meter-fill" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 600, damping: 45 }} />
      </div>
      <span className="hud-val">{pct}</span>
    </div>
  );
}

const ICONS = { copy: ClipboardCheck, timer: Timer, bell: Bell, scan: ScanText, check: Check, alert: TriangleAlert };

export function ToastView({ t }: { t: Toast }) {
  const Icon = ICONS[t.icon];
  return (
    <div className="toast">
      <span className={"t-icon " + t.icon}>
        <Icon size={15} strokeWidth={2.3} />
      </span>
      <div className="t-text">
        <b>{t.title}</b>
        {t.detail && <span>{t.detail}</span>}
      </div>
    </div>
  );
}
