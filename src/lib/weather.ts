import { useEffect, useState } from "react";
import { fetchJson, isTauri } from "./bridge";

export type Hour = { h: string; temp: number; code: number; day: boolean };
export type Weather = { city: string; temp: number; max: number; min: number; code: number; day: boolean; hours: Hour[] };

type Geo = { results?: { name: string; latitude: number; longitude: number }[] };
type Forecast = {
  current: { temperature_2m: number; weather_code: number; is_day: number };
  daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; is_day: number[] };
};

async function load(city: string): Promise<Weather | null> {
  if (!isTauri)
    return {
      city, temp: 14.2, max: 16, min: 7, code: 2, day: true,
      hours: [15, 16, 17, 18, 19].map((h, i) => ({ h: `${h}`, temp: 15 - i, code: [2, 3, 61, 3, 0][i], day: h < 18 })),
    };
  const geo = await fetchJson<Geo>(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=${encodeURIComponent(city)}`);
  const p = geo?.results?.[0];
  if (!p) return null;
  const f = await fetchJson<Forecast>(
    `https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&hourly=temperature_2m,weather_code,is_day&forecast_hours=6&timezone=auto&forecast_days=1`,
  );
  if (!f) return null;
  return {
    city: p.name,
    temp: f.current.temperature_2m,
    code: f.current.weather_code,
    day: f.current.is_day === 1,
    max: f.daily.temperature_2m_max[0],
    min: f.daily.temperature_2m_min[0],
    hours: (f.hourly?.time ?? []).slice(1, 6).map((t, i) => ({
      h: String(Number(t.slice(11, 13))),
      temp: f.hourly.temperature_2m[i + 1],
      code: f.hourly.weather_code[i + 1],
      day: f.hourly.is_day[i + 1] === 1,
    })),
  };
}

export function describe(code: number) {
  if (code === 0) return "Despejado";
  if (code <= 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code <= 48) return "Niebla";
  if (code <= 57) return "Llovizna";
  if (code <= 67 || (code >= 80 && code <= 82)) return "Lluvia";
  if (code <= 77 || code === 85 || code === 86) return "Nieve";
  return "Tormenta";
}

const cache = new Map<string, { at: number; w: Weather }>();

export function useWeather(city: string) {
  const [w, setW] = useState<Weather | null>(cache.get(city)?.w ?? null);
  useEffect(() => {
    let alive = true;
    const run = (force = false) => {
      const c = cache.get(city);
      if (!force && c && Date.now() - c.at < 30 * 60_000) return setW(c.w);
      load(city).then((r) => {
        if (!r) return;
        cache.set(city, { at: Date.now(), w: r });
        if (alive) setW(r);
      });
    };
    run();
    const id = setInterval(() => run(true), 30 * 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [city]);
  return w;
}
