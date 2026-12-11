import { useData, useUi, todayKey, waterToday } from "../lib/store";
import { useSettings } from "../lib/settings";
import { useNow } from "../lib/hooks";
import { Mascot } from "./Mascot";

export function StatusRing() {
  const ring = useSettings((s) => s.ring);
  const goal = useSettings((s) => s.waterGoal);
  const battery = useUi((s) => s.battery);
  const pad = useUi((s) => s.controller);
  const water = useData((s) => s.water);
  const tasks = useData((s) => s.tasks);

  let value: number | null = null;
  let color = "#f5f5f7";
  if (ring === "water") {
    value = waterToday(water) / goal;
    color = "#64d2ff";
  } else if (ring === "tasks") {
    const today = tasks.filter((t) => !t.done || t.day === todayKey());
    value = today.length ? today.filter((t) => t.done).length / today.length : 0;
    color = "#30d158";
  } else if (ring === "auto" && pad.connected && pad.percent != null) {
    value = pad.percent / 100;
    color = pad.charging ? "#30d158" : pad.percent <= 20 ? "#ff453a" : "#bf5af2";
  } else if (ring === "auto" && battery.has) {
    value = battery.pct / 100;
    color = battery.charging ? "#30d158" : battery.pct <= 20 ? "#ff453a" : "#f5f5f7";
  }
  if (value === null) return null;
  const C = 2 * Math.PI * 5.5;
  return (
    <svg className="status-ring" viewBox="0 0 14 14" width="14" height="14">
      <circle cx="7" cy="7" r="5.5" stroke="rgba(255,255,255,.18)" />
      <circle cx="7" cy="7" r="5.5" stroke={color} strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, value))} />
    </svg>
  );
}

export function Idle() {
  const clock = useSettings((s) => s.clock);
  const mascot = useSettings((s) => s.mascot);
  const now = new Date(useNow(15_000, clock));
  return (
    <div className="idle">
      <div className="slot">{mascot && <Mascot />}</div>
      <div className="slot">
        {clock && (
          <>
            <StatusRing />
            <span className="idle-clock">{now.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</span>
          </>
        )}
      </div>
    </div>
  );
}
