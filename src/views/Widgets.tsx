import { useState } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, MapPin, Moon, Pause, Play, Plug, Plus, RotateCcw, Snowflake, Sun, Zap } from "lucide-react";
import { useData, useUi, todayKey, waterToday } from "../lib/store";
import { cityName, useSettings, type WidgetId } from "../lib/settings";
import { describe, useWeather } from "../lib/weather";
import { fmtClock, useNow } from "../lib/hooks";
import { liters } from "./Water";

const WIDGETS: Record<WidgetId, () => React.JSX.Element> = {
  weather: WeatherCard,
  pomodoro: PomodoroCard,
  battery: BatteryCard,
  water: WaterCard,
  worldclock: WorldClockCard,
  moon: MoonCard,
  countdown: CountdownCard,
  week: WeekCard,
};

export function Widgets() {
  const slots = useSettings((s) => s.widgets);
  return (
    <div className="widgets">
      {slots.map((id, i) => {
        const W = WIDGETS[id] ?? WeatherCard;
        return <W key={i} />;
      })}
    </div>
  );
}

function weatherIcon(code: number, day: boolean) {
  if (code === 0) return day ? Sun : Moon;
  if (code <= 2) return day ? CloudSun : CloudMoon;
  if (code === 3) return Cloud;
  if (code <= 48) return CloudFog;
  if (code <= 57) return CloudDrizzle;
  if (code <= 67 || (code >= 80 && code <= 82)) return CloudRain;
  if (code <= 77 || code === 85 || code === 86) return Snowflake;
  return CloudLightning;
}

function WeatherCard() {
  const city = useSettings((s) => s.city);
  const set = useSettings((s) => s.set);
  const w = useWeather(city);
  const [edit, setEdit] = useState(false);
  const Icon = w ? weatherIcon(w.code, w.day) : Cloud;

  return (
    <div className="card weather">
      <div className="card-top">
        {edit ? (
          <input
            autoFocus
            className="field slim"
            defaultValue={city}
            onBlur={() => setEdit(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.currentTarget.value.trim()) {
                set({ city: e.currentTarget.value.trim() });
                setEdit(false);
              }
              if (e.key === "Escape") setEdit(false);
            }}
          />
        ) : (
          <button className="city" onClick={() => setEdit(true)} title="Cambiar ciudad">
            <MapPin size={11} strokeWidth={2.6} />
            {w?.city ?? city}
          </button>
        )}
        {!edit && <Icon size={18} strokeWidth={2} className="w-icon" />}
      </div>
      <div className="big">{w ? `${Math.round(w.temp)}°` : "--"}</div>
      <div className="card-foot">
        <div>{w ? describe(w.code) : "Cargando…"}</div>
        <div className="sub">{w ? `Máx ${Math.round(w.max)}°  ·  Mín ${Math.round(w.min)}°` : " "}</div>
      </div>
    </div>
  );
}

function PomodoroCard() {
  const pomo = useUi((s) => s.pomo);
  const { pomoToggle, pomoReset } = useUi.getState();
  const total = useSettings((s) => (pomo.phase === "focus" ? s.focusMin : s.breakMin)) * 60_000;
  const progress = Math.min(1, 1 - pomo.left / total);
  const R = 34;
  const C = 2 * Math.PI * R;
  const color = pomo.phase === "focus" ? "var(--orange)" : "var(--green)";

  return (
    <div className="card pomo">
      <div className="card-top">
        <span style={{ color }}>{pomo.phase === "focus" ? "Concentración" : "Descanso"}</span>
        {pomo.rounds > 0 && <span>{pomo.rounds} hoy</span>}
      </div>
      <div className="ring">
        <svg viewBox="0 0 80 80">
          <circle cx="40" cy="40" r={R} className="ring-bg" />
          <circle cx="40" cy="40" r={R} className="ring-fg" style={{ stroke: color, strokeDasharray: C, strokeDashoffset: C * (1 - progress) }} />
        </svg>
        <span>{fmtClock(pomo.left)}</span>
      </div>
      <div className="pomo-btns">
        <button className="round" onClick={pomoReset} title="Reiniciar">
          <RotateCcw size={14} strokeWidth={2.4} />
        </button>
        <button className="round main" style={{ background: color }} onClick={pomoToggle}>
          {pomo.running ? <Pause size={14} fill="currentColor" strokeWidth={0} /> : <Play size={14} fill="currentColor" strokeWidth={0} />}
        </button>
      </div>
    </div>
  );
}

function BatteryCard() {
  const b = useUi((s) => s.battery);
  if (!b.has)
    return (
      <div className="card battery">
        <div className="card-top">
          <span>Energía</span>
          <Plug size={15} />
        </div>
        <div className="big sm">Corriente</div>
        <div className="card-foot sub">Este equipo no tiene batería</div>
      </div>
    );
  const pct = Math.round(b.pct);
  const color = b.charging ? "var(--green)" : pct <= 20 ? "var(--red)" : "#f5f5f7";
  return (
    <div className="card battery">
      <div className="card-top">
        <span>Batería</span>
        {b.charging && <Zap size={14} fill="var(--green)" color="var(--green)" />}
      </div>
      <div className="big">
        {pct}
        <small>%</small>
      </div>
      <div className="card-foot">
        <div className="batt">
          <div className="batt-fill" style={{ width: `${pct}%`, background: color }} />
        </div>
        <div className="sub">{b.charging ? (pct >= 99 ? "Cargada" : "Cargando") : "Con batería"}</div>
      </div>
    </div>
  );
}

function WaterCard() {
  const ml = useData((s) => waterToday(s.water));
  const drink = useData((s) => s.drink);
  const goal = useSettings((s) => s.waterGoal);
  const glass = useSettings((s) => s.glassMl);
  const n = Math.min(10, Math.round(goal / glass));
  const filled = Math.floor((ml / goal) * n);
  return (
    <div className="card water-w">
      <div className="card-top">
        <span style={{ color: "var(--cyan)" }}>Agua</span>
        <button className="round sm" onClick={() => drink(glass)} title={`+${glass} ml`}>
          <Plus size={13} strokeWidth={2.6} />
        </button>
      </div>
      <div className="big">
        {liters(ml)}
        <small> L</small>
      </div>
      <div className="card-foot">
        <div className="glasses sm">
          {Array.from({ length: n }, (_, i) => (
            <i key={i} className={i < filled ? "on" : ""} />
          ))}
        </div>
        <div className="sub">de {liters(goal)} L hoy</div>
      </div>
    </div>
  );
}

function offsetLabel(tz: string, now: Date) {
  const there = new Date(now.toLocaleString("en-US", { timeZone: tz }));
  const here = new Date(now.toLocaleString("en-US"));
  const h = Math.round((there.getTime() - here.getTime()) / 360_000) / 10;
  return h === 0 ? "Misma hora" : `${h > 0 ? "+" : "−"}${Math.abs(h)} h`;
}

function WorldClockCard() {
  const a = useSettings((s) => s.clockA);
  const b = useSettings((s) => s.clockB);
  const now = new Date(useNow(15_000));
  return (
    <div className="card wclock">
      <div className="card-top">
        <span>Reloj mundial</span>
      </div>
      {[a, b].map((tz) => (
        <div key={tz} className="wc-row">
          <div>
            <div className="wc-city">{cityName(tz)}</div>
            <div className="sub">{offsetLabel(tz, now)}</div>
          </div>
          <span className="wc-time">{now.toLocaleTimeString("es-ES", { timeZone: tz, hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      ))}
    </div>
  );
}

const SYNODIC = 29.530588853;
export function moonInfo(d = new Date()) {
  const age = (((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000) % SYNODIC + SYNODIC) % SYNODIC;
  const illum = (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2;
  const names = ["Luna nueva", "Creciente", "Cuarto creciente", "Gibosa creciente", "Luna llena", "Gibosa menguante", "Cuarto menguante", "Menguante"];
  const name = names[Math.floor(((age + SYNODIC / 16) / SYNODIC) * 8) % 8];
  const toFull = Math.round((SYNODIC / 2 - age + SYNODIC) % SYNODIC);
  return { age, illum, name, toFull, waxing: age < SYNODIC / 2 };
}

function MoonGlyph({ size = 46 }: { size?: number }) {
  const { illum, waxing } = moonInfo();
  const r = 20;
  const rx = Math.abs(1 - 2 * illum) * r;
  const crescent = illum < 0.5;
  const d = waxing
    ? `M24 ${24 - r} A${r} ${r} 0 0 1 24 ${24 + r} A${rx} ${r} 0 0 ${crescent ? 0 : 1} 24 ${24 - r}Z`
    : `M24 ${24 - r} A${r} ${r} 0 0 0 24 ${24 + r} A${rx} ${r} 0 0 ${crescent ? 1 : 0} 24 ${24 - r}Z`;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size}>
      <circle cx="24" cy="24" r={r} fill="rgba(255,255,255,.1)" />
      <path d={d} fill="#f2efe6" />
    </svg>
  );
}

function MoonCard() {
  const m = moonInfo();
  return (
    <div className="card moon">
      <div className="card-top">
        <span>Luna</span>
        <span>{Math.round(m.illum * 100)} %</span>
      </div>
      <MoonGlyph />
      <div className="card-foot">
        <div>{m.name}</div>
        <div className="sub">{m.toFull === 0 ? "Luna llena hoy" : `Luna llena en ${m.toFull} días`}</div>
      </div>
    </div>
  );
}

function CountdownCard() {
  const name = useSettings((s) => s.countdownName);
  const date = useSettings((s) => s.countdownDate);
  const [y, m, d] = date.split("-").map(Number);
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const days = Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86_400_000);
  return (
    <div className="card countdown">
      <div className="card-top">
        <span>Cuenta atrás</span>
      </div>
      <div className="big">
        {Math.abs(days)}
        <small> {Math.abs(days) === 1 ? "día" : "días"}</small>
      </div>
      <div className="card-foot">
        <div>{days >= 0 ? `para ${name}` : `desde ${name}`}</div>
        <div className="sub">{new Date(y, m - 1, d).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}</div>
      </div>
    </div>
  );
}

function WeekCard() {
  const weekStart = useSettings((s) => s.weekStart);
  const tasks = useData((s) => s.tasks);
  const events = useData((s) => s.events);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() - weekStart + 7) % 7));
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const pending = tasks.filter((t) => !t.done && t.day <= todayKey());
  const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const nextTask = pending.filter((t) => t.time && t.time >= hm).sort((a, b) => a.time!.localeCompare(b.time!))[0];
  const nextEvent = events.find((e) => !e.allDay && e.start > Date.now() && new Date(e.start).toDateString() === now.toDateString());
  const next =
    nextEvent && (!nextTask || new Date(nextEvent.start).toTimeString().slice(0, 5) < nextTask.time!)
      ? `${nextEvent.title}, ${new Date(nextEvent.start).toTimeString().slice(0, 5)}`
      : nextTask
        ? `${nextTask.text}, ${nextTask.time}`
        : null;
  return (
    <div className="card weekw">
      <div className="card-top">
        <span>Esta semana</span>
      </div>
      <div className="week-row">
        {days.map((d, i) => (
          <div key={i} className={"wd" + (d.toDateString() === now.toDateString() ? " on" : "")}>
            <span>{"DLMXJVS"[d.getDay()]}</span>
            <b>{d.getDate()}</b>
          </div>
        ))}
      </div>
      <div className="card-foot">
        <div>{pending.length ? `${pending.length} ${pending.length === 1 ? "tarea" : "tareas"} hoy` : "Día despejado"}</div>
        <div className="sub">{next ? `Siguiente: ${next}` : " "}</div>
      </div>
    </div>
  );
}
