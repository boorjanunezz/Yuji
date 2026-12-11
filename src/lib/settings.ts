import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PageId = "music" | "today" | "widgets" | "water" | "pet" | "notifications" | "clipboard" | "shelf";
export type WidgetId = "weather" | "pomodoro" | "battery" | "water" | "worldclock" | "moon" | "countdown" | "week" | "notes" | "timer" | "controller" | "games";
export type HudKey = "volume" | "brightness" | "caps" | "battery" | "wifi" | "bluetooth";

export type Settings = {
  size: "auto" | number;
  minimal: boolean;
  mascot: boolean;
  clock: boolean;
  sounds: boolean;
  hideFullscreen: boolean;
  ring: "auto" | "water" | "tasks" | "off";
  monitor: string | null;
  pages: { id: PageId; on: boolean }[];
  style: "classic" | "floating";
  glass: boolean;
  glassTint: number;
  accent: string;
  appVolume: boolean;
  petNag: boolean;
  openOn: "hover" | "click";
  speed: "normal" | "fast";
  motionBlur: boolean;
  lyrics: boolean;
  lyricsOffset: number;
  notifications: boolean;
  notifPreview: boolean;
  widgets: WidgetId[];
  city: string;
  clockA: string;
  clockB: string;
  countdownName: string;
  countdownDate: string;
  remindStart: boolean;
  remindEnd: boolean;
  snoozeMin: number;
  weekStart: 0 | 1;
  calView: "month" | "week";
  icalUrl: string;
  eventLeadMin: number;
  waterGoal: number;
  glassMl: number;
  waterRemind: number;
  focusMin: number;
  breakMin: number;
  shelfStartEmpty: boolean;
  clipHistory: boolean;
  clipMax: number;
  clipPersist: boolean;
  hud: Record<HudKey, boolean>;
};

export const DEFAULTS: Settings = {
  size: "auto",
  minimal: false,
  mascot: true,
  clock: true,
  sounds: true,
  hideFullscreen: true,
  ring: "auto",
  monitor: null,
  pages: (["music", "today", "widgets", "water", "pet", "notifications", "clipboard", "shelf"] as PageId[]).map((id) => ({ id, on: true })),
  style: "classic",
  glass: false,
  glassTint: 40,
  accent: "auto",
  appVolume: true,
  petNag: true,
  openOn: "hover",
  speed: "normal",
  motionBlur: false,
  lyrics: true,
  lyricsOffset: 300,
  notifications: true,
  notifPreview: false,
  widgets: ["weather", "pomodoro", "battery"],
  city: "Madrid",
  clockA: "Asia/Tokyo",
  clockB: "Europe/London",
  countdownName: "Año Nuevo",
  countdownDate: `${new Date().getFullYear() + 1}-01-01`,
  remindStart: true,
  remindEnd: true,
  snoozeMin: 10,
  weekStart: 1,
  calView: "month",
  icalUrl: "",
  eventLeadMin: 10,
  waterGoal: 2000,
  glassMl: 250,
  waterRemind: 0,
  focusMin: 25,
  breakMin: 5,
  shelfStartEmpty: false,
  clipHistory: true,
  clipMax: 50,
  clipPersist: true,
  hud: { volume: true, brightness: true, caps: true, battery: true, wifi: true, bluetooth: true },
};

type Store = Settings & { set: (p: Partial<Settings>) => void; reset: () => void };

export const useSettings = create<Store>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (p) => set(p),
      reset: () => set(DEFAULTS),
    }),
    {
      name: "isla-settings",
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Settings>;
        const pages = [...(p.pages ?? [])].filter((x) => DEFAULTS.pages.some((d) => d.id === x.id));
        for (const d of DEFAULTS.pages) if (!pages.some((x) => x.id === d.id)) pages.push(d);
        return { ...current, ...p, pages, hud: { ...DEFAULTS.hud, ...p.hud } };
      },
    },
  ),
);

export const S = () => useSettings.getState();

export function notchScale(s: Settings["size"]) {
  return (s === "auto" ? 1 : s) * 0.82;
}

export const CITIES: { tz: string; name: string }[] = [
  { tz: "Pacific/Honolulu", name: "Honolulu" },
  { tz: "America/Los_Angeles", name: "Los Ángeles" },
  { tz: "America/Mexico_City", name: "Ciudad de México" },
  { tz: "America/Chicago", name: "Chicago" },
  { tz: "America/Bogota", name: "Bogotá" },
  { tz: "America/Lima", name: "Lima" },
  { tz: "America/New_York", name: "Nueva York" },
  { tz: "America/Toronto", name: "Toronto" },
  { tz: "America/Santiago", name: "Santiago" },
  { tz: "America/Argentina/Buenos_Aires", name: "Buenos Aires" },
  { tz: "America/Sao_Paulo", name: "São Paulo" },
  { tz: "Atlantic/Canary", name: "Canarias" },
  { tz: "Europe/London", name: "Londres" },
  { tz: "Europe/Madrid", name: "Madrid" },
  { tz: "Europe/Paris", name: "París" },
  { tz: "Europe/Berlin", name: "Berlín" },
  { tz: "Europe/Moscow", name: "Moscú" },
  { tz: "Asia/Dubai", name: "Dubái" },
  { tz: "Asia/Kolkata", name: "India" },
  { tz: "Asia/Singapore", name: "Singapur" },
  { tz: "Asia/Shanghai", name: "Shanghái" },
  { tz: "Asia/Seoul", name: "Seúl" },
  { tz: "Asia/Tokyo", name: "Tokio" },
  { tz: "Australia/Sydney", name: "Sídney" },
  { tz: "Pacific/Auckland", name: "Auckland" },
];

export const cityName = (tz: string) => CITIES.find((c) => c.tz === tz)?.name ?? tz.split("/").pop()!.replace(/_/g, " ");

export const ACCENTS: [string, string][] = [
  ["auto", "Auto"],
  ["#0a84ff", "Azul"],
  ["#bf5af2", "Morado"],
  ["#ff375f", "Rosa"],
  ["#ff453a", "Rojo"],
  ["#ff9f0a", "Naranja"],
  ["#ffd60a", "Amarillo"],
  ["#30d158", "Verde"],
  ["#64d2ff", "Cian"],
  ["#8e8e93", "Grafito"],
];

export function useRootAccent() {
  const accent = useSettings((s) => s.accent);
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", accent === "auto" ? "#0a84ff" : accent);
  }, [accent]);
}
