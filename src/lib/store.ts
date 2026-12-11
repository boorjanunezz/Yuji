import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { HudEvent, Media } from "./bridge";
import { S, type PageId } from "./settings";
import { chime } from "./sound";

export type Tab = PageId;
export type Task = {
  id: string;
  text: string;
  time?: string;
  end?: string;
  done: boolean;
  day: string;
  due?: string;
  notified?: boolean;
  notifiedEnd?: boolean;
  snoozeUntil?: number;
};
export type Clip = { id: string; text: string; at: number; pinned?: boolean };
export type ShelfItem = { path: string; name: string; ext: string; at: number };
export type CalEvent = { id: string; title: string; start: number; end: number; allDay: boolean };
export type Notif = { id: string; app: string; title: string; body: string; at: number };
export type ToastIcon =
  | "copy" | "timer" | "bell" | "scan" | "check" | "alert" | "app" | "water" | "calendar"
  | "gamepad" | "headphones" | "keyboard" | "mouse" | "phone" | "bluetooth" | "wifi" | "wifi-off" | "plug" | "unplug" | "battery-low" | "pet";
export type Toast = {
  kind: "toast";
  icon: ToastIcon;
  title: string;
  detail?: string;
  letter?: string;
  action?: { label: string; run: () => void };
};
export type Notice = HudEvent | Toast;

export const todayKey = (d = new Date()) => d.toLocaleDateString("sv-SE");
export const uid = () => Math.random().toString(36).slice(2, 10);

const RANGE = /(?:\ba las\s+|\bde\s+)?\b([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(?:-|–|a)\s*([01]?\d|2[0-3])[:.]([0-5]\d))?\b/i;

type Data = {
  tab: Tab;
  tasks: Task[];
  clips: Clip[];
  shelf: ShelfItem[];
  water: { day: string; ml: number };
  events: CalEvent[];
  notes: string;
  setNotes: (notes: string) => void;
  games: Record<string, Record<string, number>>;
  addGame: (name: string, secs: number) => void;
  setTab: (t: Tab) => void;
  addTask: (raw: string, due?: string) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  patchTask: (id: string, p: Partial<Task>) => void;
  addClip: (text: string) => void;
  togglePin: (id: string) => void;
  clearClips: () => void;
  addShelf: (paths: string[]) => void;
  removeShelf: (path: string) => void;
  clearShelf: () => void;
  drink: (ml: number) => void;
  setEvents: (e: CalEvent[]) => void;
};

const hhmm = (h: string, m: string) => `${h.padStart(2, "0")}:${m}`;

export const useData = create<Data>()(
  persist(
    (set) => ({
      tab: "today",
      tasks: [],
      clips: [],
      shelf: [],
      water: { day: todayKey(), ml: 0 },
      events: [],
      notes: "",
      setNotes: (notes) => set({ notes }),
      games: {},
      addGame: (name, secs) =>
        set((s) => {
          const day = todayKey();
          const cut = todayKey(new Date(Date.now() - 30 * 86_400_000));
          const games = Object.fromEntries(Object.entries(s.games).filter(([d]) => d >= cut));
          games[day] = { ...games[day], [name]: (games[day]?.[name] ?? 0) + secs };
          return { games };
        }),
      setTab: (tab) => set({ tab }),
      addTask: (raw, due) => {
        const m = raw.match(RANGE);
        const time = m ? hhmm(m[1], m[2]) : undefined;
        const end = m?.[3] ? hhmm(m[3], m[4]) : undefined;
        const text = (m ? raw.replace(m[0], "") : raw).replace(/\s{2,}/g, " ").trim();
        if (!text) return;
        set((s) => ({ tasks: [...s.tasks, { id: uid(), text, time, end, done: false, day: todayKey(), due }] }));
      },
      toggleTask: (id) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done, day: todayKey() } : t)) })),
      removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
      patchTask: (id, p) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) })),
      addClip: (text) =>
        set((s) => {
          if (!text.trim() || !S().clipHistory) return s;
          const prev = s.clips.find((c) => c.text === text);
          const rest = s.clips.filter((c) => c.text !== text);
          const clip = { id: prev?.id ?? uid(), text, at: Date.now(), pinned: prev?.pinned };
          const unpinned = rest.filter((c) => !c.pinned).slice(0, Math.max(0, S().clipMax - 1));
          return { clips: [clip, ...rest.filter((c) => c.pinned), ...unpinned].sort((a, b) => b.at - a.at) };
        }),
      togglePin: (id) => set((s) => ({ clips: s.clips.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)) })),
      clearClips: () => set((s) => ({ clips: s.clips.filter((c) => c.pinned) })),
      addShelf: (paths) =>
        set((s) => {
          const known = new Set(s.shelf.map((f) => f.path));
          const added = paths
            .filter((p) => !known.has(p))
            .map((path) => {
              const name = path.split(/[\\/]/).pop() ?? path;
              const dot = name.lastIndexOf(".");
              return { path, name, ext: dot > 0 ? name.slice(dot + 1).toLowerCase() : "", at: Date.now() };
            });
          return { shelf: [...added, ...s.shelf] };
        }),
      removeShelf: (path) => set((s) => ({ shelf: s.shelf.filter((f) => f.path !== path) })),
      clearShelf: () => set({ shelf: [] }),
      drink: (ml) =>
        set((s) => {
          const day = todayKey();
          const base = s.water.day === day ? s.water.ml : 0;
          return { water: { day, ml: Math.max(0, base + ml) } };
        }),
      setEvents: (events) => set({ events }),
    }),
    {
      name: "isla",
      onRehydrateStorage: () => (s) => {
        if (!s) return;
        const today = todayKey();
        const st = S();
        useData.setState({
          tasks: s.tasks.filter((t) => !t.done || t.day === today),
          clips: st.clipPersist ? s.clips : s.clips.filter((c) => c.pinned),
          shelf: st.shelfStartEmpty ? [] : s.shelf,
          water: s.water?.day === today ? s.water : { day: today, ml: 0 },
        });
      },
    },
  ),
);

export const waterToday = (w: Data["water"]) => (w.day === todayKey() ? w.ml : 0);

type Phase = "focus" | "break";

type Ui = {
  controller: { connected: boolean; name?: string; percent?: number | null; charging?: boolean };
  open: boolean;
  compact: boolean;
  glassReady: boolean;
  glassNonce: number;
  volume: { value: number; muted: boolean };
  notice: Notice | null;
  ocrBusy: boolean;
  draggingOut: boolean;
  gameActive: boolean;
  fileOver: boolean;
  media: Media;
  notifs: Notif[];
  battery: { has: boolean; pct: number; charging: boolean };
  pomo: { phase: Phase; running: boolean; endsAt: number; left: number; rounds: number };
  setOpen: (open: boolean) => void;
  notify: (n: Notice, ms?: number) => void;
  setMedia: (m: Media) => void;
  set: (p: Partial<Ui>) => void;
  pomoToggle: () => void;
  pomoReset: () => void;
  pomoTick: () => void;
  timer: { endsAt: number; total: number; left: number };
  timerStart: (ms: number) => void;
  timerStop: () => void;
};

const blankMedia: Media = { has: false, title: "", artist: "", album: "", playing: false, positionMs: 0, durationMs: 0, updatedAt: 0, art: null };
const phaseMs = (p: Phase) => (p === "focus" ? S().focusMin : S().breakMin) * 60_000;
let noticeTimer: number | undefined;

export const useUi = create<Ui>()((set, get) => ({
  open: false,
  compact: false,
  glassReady: false,
  glassNonce: 0,
  volume: { value: 0.5, muted: false },
  notice: null,
  ocrBusy: false,
  draggingOut: false,
  gameActive: false,
  fileOver: false,
  media: blankMedia,
  notifs: [],
  battery: { has: false, pct: 0, charging: false },
  pomo: { phase: "focus", running: false, endsAt: 0, left: 25 * 60_000, rounds: 0 },
  controller: { connected: false },
  setOpen: (open) => set({ open }),
  notify: (notice, ms = 1800) => {
    clearTimeout(noticeTimer);
    set({ notice });
    noticeTimer = window.setTimeout(() => set({ notice: null }), ms);
  },
  setMedia: (media) => set({ media }),
  set: (p) => set(p),
  pomoToggle: () => {
    const p = get().pomo;
    set({ pomo: p.running ? { ...p, running: false, left: Math.max(0, p.endsAt - Date.now()) } : { ...p, running: true, endsAt: Date.now() + p.left } });
  },
  pomoReset: () => set({ pomo: { phase: "focus", running: false, endsAt: 0, left: phaseMs("focus"), rounds: get().pomo.rounds } }),
  timer: { endsAt: 0, total: 0, left: 0 },
  timerStart: (ms) => set({ timer: { endsAt: Date.now() + ms, total: ms, left: ms } }),
  timerStop: () => set({ timer: { endsAt: 0, total: 0, left: 0 } }),
  pomoTick: () => {
    const t = get().timer;
    if (t.endsAt) {
      const left = t.endsAt - Date.now();
      if (left > 0) set({ timer: { ...t, left } });
      else {
        set({ timer: { endsAt: 0, total: 0, left: 0 } });
        chime("done");
        get().notify({ kind: "toast", icon: "timer", title: "Tiempo", detail: `Temporizador de ${Math.round(t.total / 60_000)} min`, action: { label: "+1 min", run: () => get().timerStart(60_000) } }, 8000);
      }
    }
    const p = get().pomo;
    if (!p.running) return;
    const left = p.endsAt - Date.now();
    if (left > 0) return set({ pomo: { ...p, left } });
    const phase: Phase = p.phase === "focus" ? "break" : "focus";
    set({ pomo: { phase, running: false, endsAt: 0, left: phaseMs(phase), rounds: p.rounds + (p.phase === "focus" ? 1 : 0) } });
    chime("done");
    get().notify(
      phase === "break"
        ? { kind: "toast", icon: "timer", title: "Buen trabajo", detail: `Descanso de ${S().breakMin} min`, action: { label: "Empezar", run: () => get().pomoToggle() } }
        : { kind: "toast", icon: "timer", title: "Descanso terminado", detail: "¿Otra ronda?", action: { label: "Empezar", run: () => get().pomoToggle() } },
      8000,
    );
  },
}));
