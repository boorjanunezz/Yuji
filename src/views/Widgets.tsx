import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BatteryMedium, CalendarRange, Check, Clock, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Droplet, Ellipsis, Globe, Hourglass,
  Gamepad2, MapPin, Moon, MoonStar, Swords, Pause, Pencil, Play, Plug, Plus, RotateCcw, Snowflake, StickyNote, Sun, Timer, X, Zap,
} from "lucide-react";
import { useData, useUi, todayKey, waterToday } from "../lib/store";
import { CITIES, cityName, useSettings, type WidgetId } from "../lib/settings";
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
  notes: NotesCard,
  timer: TimerCard,
  controller: ControllerCard,
  games: GamesCard,
};

const META: Record<WidgetId, { label: string; icon: typeof Cloud }> = {
  weather: { label: "Tiempo", icon: CloudSun },
  pomodoro: { label: "Pomodoro", icon: Timer },
  timer: { label: "Timer", icon: Hourglass },
  notes: { label: "Notas", icon: StickyNote },
  water: { label: "Agua", icon: Droplet },
  battery: { label: "Batería", icon: BatteryMedium },
  worldclock: { label: "Relojes", icon: Globe },
  moon: { label: "Luna", icon: MoonStar },
  countdown: { label: "Días para…", icon: CalendarRange },
  week: { label: "Semana", icon: Clock },
  controller: { label: "Mando", icon: Gamepad2 },
  games: { label: "Juegos", icon: Swords },
};

export function Widgets() {
  const slots = useSettings((s) => s.widgets);
  const set = useSettings((s) => s.set);
  const [picking, setPicking] = useState<number | null>(null);
  return (
    <div className="widgets">
      {slots.map((id, i) => {
        const W = WIDGETS[id] ?? WeatherCard;
        return (
          <div key={i} className="wslot">
            <W />
            <button className="swap" onClick={() => setPicking(picking === i ? null : i)} title="Cambiar widget">
              <Ellipsis size={14} />
            </button>
            <AnimatePresence>
              {picking === i && (
                <motion.div
                  className="picker"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                >
                  <div className="picker-head">
                    <span>Cambiar widget</span>
                    <button onClick={() => setPicking(null)}>
                      <X size={13} />
                    </button>
                  </div>
                  <div className="picker-grid">
                    {(Object.keys(META) as WidgetId[]).map((w) => {
                      const M = META[w];
                      return (
                        <button
                          key={w}
                          className={w === id ? "on" : ""}
                          onClick={() => {
                            const next = [...slots];
                            const j = next.indexOf(w);
                            if (j >= 0) next[j] = id;
                            next[i] = w;
                            set({ widgets: next });
                            setPicking(null);
                          }}
                        >
                          <M.icon size={15} />
                          <span>{M.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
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
  const [hourly, setHourly] = useState(false);
  const Icon = w ? weatherIcon(w.code, w.day) : Cloud;

  if (hourly && w?.hours.length)
    return (
      <div className="card weather" onClick={() => setHourly(false)}>
        <div className="card-top">
          <span className="city">
            <MapPin size={11} strokeWidth={2.6} />
            {w.city}
          </span>
          <span>Próximas horas</span>
        </div>
        <div className="hours">
          {w.hours.map((h) => {
            const I = weatherIcon(h.code, h.day);
            return (
              <div key={h.h}>
                <span>{h.h}h</span>
                <I size={16} />
                <b>{Math.round(h.temp)}°</b>
              </div>
            );
          })}
        </div>
        <div className="card-foot sub">Toca para volver</div>
      </div>
    );

  return (
    <div className="card weather" onClick={(e) => !edit && (e.target as HTMLElement).closest(".city") === null && setHourly(true)}>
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
  const set = useSettings((s) => s.set);
  const now = new Date(useNow(15_000));
  return (
    <div className="card wclock">
      <div className="card-top">
        <span>Reloj mundial</span>
      </div>
      {[a, b].map((tz, i) => (
        <div key={i} className="wc-row">
          <div>
            <label className="wc-city pick">
              {cityName(tz)}
              <select value={tz} onChange={(e) => set(i === 0 ? { clockA: e.target.value } : { clockB: e.target.value })}>
                {CITIES.map((c) => (
                  <option key={c.tz} value={c.tz}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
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
  const set = useSettings((s) => s.set);
  const [edit, setEdit] = useState(false);
  const [y, m, d] = date.split("-").map(Number);
  if (edit)
    return (
      <div className="card countdown edit">
        <div className="card-top">
          <span>Cuenta atrás</span>
          <button className="round sm" onClick={() => setEdit(false)}>
            <Check size={13} strokeWidth={2.6} />
          </button>
        </div>
        <input className="field slim" defaultValue={name} placeholder="Nombre" onChange={(e) => set({ countdownName: e.target.value })} />
        <input className="field slim" type="date" defaultValue={date} onChange={(e) => e.target.value && set({ countdownDate: e.target.value })} />
      </div>
    );
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const days = Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86_400_000);
  return (
    <div className="card countdown">
      <div className="card-top">
        <span>Cuenta atrás</span>
        <button className="round sm ghost" onClick={() => setEdit(true)} title="Editar">
          <Pencil size={12} />
        </button>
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
  const pending = tasks.filter((t) => !t.done && t.day <= todayKey() && (!t.due || t.due <= todayKey()));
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
    <div className="card weekw clickable" onClick={() => useData.getState().setTab("today")}>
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

function NotesCard() {
  const notes = useData((s) => s.notes);
  const setNotes = useData((s) => s.setNotes);
  return (
    <div className="card notes">
      <div className="card-top">
        <span style={{ color: "var(--yellow, #ffd60a)" }}>Notas</span>
      </div>
      <textarea value={notes} placeholder="Escribe algo…" spellCheck={false} onChange={(e) => setNotes(e.target.value)} />
    </div>
  );
}

const PRESETS = [1, 5, 10, 25];

function TimerCard() {
  const t = useUi((s) => s.timer);
  const { timerStart, timerStop } = useUi.getState();
  const [mins, setMins] = useState(5);
  const R = 34;
  const C = 2 * Math.PI * R;
  const running = t.endsAt > 0;
  const progress = running ? 1 - t.left / t.total : 0;
  return (
    <div className="card pomo timer">
      <div className="card-top">
        <span style={{ color: "var(--cyan)" }}>Temporizador</span>
      </div>
      <div className="ring">
        <svg viewBox="0 0 80 80">
          <circle cx="40" cy="40" r={R} className="ring-bg" />
          <circle cx="40" cy="40" r={R} className="ring-fg" style={{ stroke: "var(--cyan)", strokeDasharray: C, strokeDashoffset: C * progress }} />
        </svg>
        {running ? (
          <span>{fmtClock(t.left)}</span>
        ) : (
          <span className="tmin" onWheel={(e) => setMins(Math.max(1, Math.min(180, mins - Math.sign(e.deltaY))))}>
            {mins}
            <small>min</small>
          </span>
        )}
      </div>
      {running ? (
        <div className="pomo-btns">
          <button className="round" onClick={timerStop} title="Parar">
            <X size={14} strokeWidth={2.6} />
          </button>
          <button className="round" onClick={() => timerStart(t.left + 60_000)} title="+1 min">
            <Plus size={14} strokeWidth={2.6} />
          </button>
        </div>
      ) : (
        <div className="presets">
          {PRESETS.map((p) => (
            <button key={p} className={p === mins ? "on" : ""} onClick={() => setMins(p)} onDoubleClick={() => timerStart(p * 60_000)}>
              {p}
            </button>
          ))}
          <button className="go" onClick={() => timerStart(mins * 60_000)}>
            <Play size={12} fill="currentColor" strokeWidth={0} />
          </button>
        </div>
      )}
    </div>
  );
}

function ControllerCard() {
  const c = useUi((s) => s.controller);
  const pct = c.percent ?? null;
  const color = c.charging ? "var(--green)" : pct != null && pct <= 20 ? "var(--red)" : "#bf5af2";
  return (
    <div className="card battery pad">
      <div className="card-top">
        <span style={{ color: "#bf5af2" }}>Mando</span>
        {c.charging ? <Zap size={14} fill="var(--green)" color="var(--green)" /> : <Gamepad2 size={15} />}
      </div>
      {c.connected ? (
        <>
          <div className="big">
            {pct ?? "—"}
            {pct != null && <small>%</small>}
          </div>
          <div className="card-foot">
            <div className="batt">
              <div className="batt-fill" style={{ width: `${pct ?? 0}%`, background: color }} />
            </div>
            <div className="sub ell">{c.name}</div>
          </div>
        </>
      ) : (
        <>
          <div className="big sm">Sin mando</div>
          <div className="card-foot sub">Conecta tu mando Xbox</div>
        </>
      )}
    </div>
  );
}

const dur = (s: number) => {
  if (s < 60) return s ? "<1 min" : "0 min";
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${m ? `${m} min` : ""}`.trim() : `${m} min`;
};

function GamesCard() {
  const games = useData((s) => s.games);
  const today = games[todayKey()] ?? {};
  const list = Object.entries(today).sort((a, b) => b[1] - a[1]);
  const total = list.reduce((n, [, s]) => n + s, 0);
  const week = Object.entries(games)
    .filter(([d]) => d > todayKey(new Date(Date.now() - 7 * 86_400_000)))
    .reduce((n, [, g]) => n + Object.values(g).reduce((a, b) => a + b, 0), 0);
  const top = list[0]?.[1] ?? 1;
  return (
    <div className="card games">
      <div className="card-top">
        <span style={{ color: "#ff375f" }}>Jugado hoy</span>
        <span>{dur(total)}</span>
      </div>
      <div className="game-list">
        {list.length ? (
          list.slice(0, 3).map(([name, s]) => (
            <div key={name} className="game">
              <div className="game-row">
                <span className="ell">{name}</span>
                <span>{dur(s)}</span>
              </div>
              <div className="game-bar">
                <div style={{ width: `${(s / top) * 100}%` }} />
              </div>
            </div>
          ))
        ) : (
          <div className="sub">Aún no has jugado hoy</div>
        )}
      </div>
      <div className="card-foot sub">Esta semana: {dur(week)}</div>
    </div>
  );
}
