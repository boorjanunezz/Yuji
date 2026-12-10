import { useEffect, useState } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, MapPin, Moon, Pause, Play, Plug, RotateCcw, Snowflake, Sun, Zap } from "lucide-react";
import { call, type Battery } from "../lib/bridge";
import { useData, useUi } from "../lib/store";
import { describe, useWeather } from "../lib/weather";
import { fmtClock } from "../lib/hooks";

export function Widgets() {
  return (
    <div className="widgets">
      <WeatherCard />
      <PomodoroCard />
      <BatteryCard />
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
  const city = useData((s) => s.city);
  const setCity = useData((s) => s.setCity);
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
                setCity(e.currentTarget.value.trim());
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
  const total = useData((s) => (pomo.phase === "focus" ? s.focusMin : s.breakMin)) * 60_000;
  const progress = Math.min(1, 1 - pomo.left / total);
  const R = 34;
  const C = 2 * Math.PI * R;
  const color = pomo.phase === "focus" ? "var(--orange)" : "var(--green)";

  return (
    <div className="card pomo">
      <div className="card-top">
        <span style={{ color }}>{pomo.phase === "focus" ? "Concentración" : "Descanso"}</span>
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
  const [b, setB] = useState<Battery | null>(null);
  useEffect(() => {
    const load = () => call<Battery>("battery").then(setB);
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, []);

  if (b && !b.hasBattery)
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

  const pct = Math.round(b?.percent ?? 0);
  const color = b?.charging || b?.plugged ? "var(--green)" : pct <= 20 ? "var(--red)" : "#f5f5f7";
  const left = b?.secsLeft ? `${Math.floor(b.secsLeft / 3600)} h ${Math.floor((b.secsLeft % 3600) / 60)} min restantes` : "Con batería";
  const status = !b ? " " : b.charging ? "Cargando" : b.plugged ? (pct >= 99 ? "Cargada" : "Conectada") : left;

  return (
    <div className="card battery">
      <div className="card-top">
        <span>Batería</span>
        {(b?.charging || b?.plugged) && <Zap size={14} fill="var(--green)" color="var(--green)" />}
      </div>
      <div className="big">
        {pct}
        <small>%</small>
      </div>
      <div className="card-foot">
        <div className="batt">
          <div className="batt-fill" style={{ width: `${pct}%`, background: color }} />
        </div>
        <div className="sub">{status}</div>
      </div>
    </div>
  );
}
