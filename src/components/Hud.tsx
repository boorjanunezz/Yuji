import { motion } from "motion/react";
import {
  ArrowBigUp, BatteryLow, Bell, Bluetooth, CalendarClock, Check, ClipboardCheck, Droplet, Gamepad2, Headphones, Keyboard, Mouse, PawPrint, Plug, PlugZap,
  ScanText, Smartphone, Sun, SunDim, Timer, TriangleAlert, Unplug, Volume, Volume1, Volume2, VolumeX, Wifi, WifiOff,
} from "lucide-react";
import type { HudEvent } from "../lib/bridge";
import { useUi, type Toast } from "../lib/store";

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

const ICONS = {
  copy: ClipboardCheck, timer: Timer, bell: Bell, scan: ScanText, check: Check, alert: TriangleAlert, app: Bell, water: Droplet, calendar: CalendarClock,
  gamepad: Gamepad2, headphones: Headphones, keyboard: Keyboard, mouse: Mouse, phone: Smartphone, bluetooth: Bluetooth, wifi: Wifi, "wifi-off": WifiOff,
  plug: PlugZap, unplug: Unplug, "battery-low": BatteryLow, pet: PawPrint,
} satisfies Record<Toast["icon"], unknown>;

const TONE: Record<string, string> = {
  copy: "blue", scan: "blue", calendar: "blue", water: "cyan", wifi: "blue", bluetooth: "blue", gamepad: "green", headphones: "purple", keyboard: "blue",
  mouse: "blue", phone: "blue", timer: "orange", bell: "orange", check: "green", plug: "green", alert: "red", "battery-low": "red", "wifi-off": "gray", unplug: "gray", pet: "pink",
};

export function ToastView({ t }: { t: Toast }) {
  const Icon = ICONS[t.icon] ?? Plug;
  return (
    <div className="toast">
      <span className={"t-icon " + (TONE[t.icon] ?? "gray")}>{t.letter ? <b>{t.letter}</b> : <Icon size={15} strokeWidth={2.3} />}</span>
      <div className="t-text">
        <b>{t.title}</b>
        {t.detail && <span>{t.detail}</span>}
      </div>
      {t.action && (
        <button
          className="t-action"
          onClick={(e) => {
            e.stopPropagation();
            t.action!.run();
            useUi.getState().set({ notice: null });
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  );
}
