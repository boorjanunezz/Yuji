import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { HudEvent, Media } from "./bridge";

export type Tab = "music" | "today" | "widgets" | "clipboard" | "shelf";
export type Task = { id: string; text: string; time?: string; done: boolean; day: string; notified?: boolean };
export type Clip = { id: string; text: string; at: number; pinned?: boolean };
export type ShelfItem = { path: string; name: string; ext: string; at: number };
export type Toast = {
  kind: "toast";
  icon: "copy" | "timer" | "bell" | "scan" | "check" | "alert";
  title: string;
  detail?: string;
};
export type Notice = HudEvent | Toast;

export const todayKey = () => new Date().toLocaleDateString("sv-SE");
export const uid = () => Math.random().toString(36).slice(2, 10);

const TIME = /(?:\ba las\s+)?\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/i;

type Data = {
  tab: Tab;
  city: string;
  focusMin: number;
  breakMin: number;
  tasks: Task[];
  clips: Clip[];
  shelf: ShelfItem[];
  setTab: (t: Tab) => void;
  setCity: (c: string) => void;
  addTask: (raw: string) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  markNotified: (id: string) => void;
  addClip: (text: string) => void;
  togglePin: (id: string) => void;
  removeClip: (id: string) => void;
  clearClips: () => void;
  addShelf: (paths: string[]) => void;
  removeShelf: (path: string) => void;
  clearShelf: () => void;
};

export const useData = create<Data>()(
  persist(
    (set) => ({
      tab: "today",
      city: "Madrid",
      focusMin: 25,
      breakMin: 5,
      tasks: [],
      clips: [],
      shelf: [],
      setTab: (tab) => set({ tab }),
      setCity: (city) => set({ city }),
      addTask: (raw) => {
        const m = raw.match(TIME);
        const time = m ? `${m[1].padStart(2, "0")}:${m[2]}` : undefined;
        const text = (m ? raw.replace(m[0], "") : raw).replace(/\s{2,}/g, " ").trim();
        if (!text) return;
        set((s) => ({ tasks: [...s.tasks, { id: uid(), text, time, done: false, day: todayKey() }] }));
      },
      toggleTask: (id) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done, day: todayKey() } : t)) })),
      removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
      markNotified: (id) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, notified: true } : t)) })),
      addClip: (text) =>
        set((s) => {
          if (!text.trim()) return s;
          const prev = s.clips.find((c) => c.text === text);
          const rest = s.clips.filter((c) => c.text !== text);
          const clip = { id: prev?.id ?? uid(), text, at: Date.now(), pinned: prev?.pinned };
          const unpinned = rest.filter((c) => !c.pinned).slice(0, 150);
          return { clips: [clip, ...rest.filter((c) => c.pinned), ...unpinned].sort((a, b) => b.at - a.at) };
        }),
      togglePin: (id) => set((s) => ({ clips: s.clips.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)) })),
      removeClip: (id) => set((s) => ({ clips: s.clips.filter((c) => c.id !== id) })),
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
    }),
    {
      name: "isla",
      onRehydrateStorage: () => (s) => {
        if (!s) return;
        const today = todayKey();
        useData.setState({ tasks: s.tasks.filter((t) => !t.done || t.day === today) });
      },
    },
  ),
);

type Phase = "focus" | "break";

type Ui = {
  open: boolean;
  notice: Notice | null;
  ocrBusy: boolean;
  draggingOut: boolean;
  fileOver: boolean;
  media: Media;
  pomo: { phase: Phase; running: boolean; endsAt: number; left: number };
  setOpen: (open: boolean) => void;
  notify: (n: Notice, ms?: number) => void;
  setMedia: (m: Media) => void;
  set: (p: Partial<Ui>) => void;
  pomoToggle: () => void;
  pomoReset: () => void;
  pomoTick: () => void;
};

const blankMedia: Media = { has: false, title: "", artist: "", album: "", playing: false, positionMs: 0, durationMs: 0, updatedAt: 0, art: null };
const minutes = (p: Phase) => (p === "focus" ? useData.getState().focusMin : useData.getState().breakMin) * 60_000;
let noticeTimer: number | undefined;

export const useUi = create<Ui>()((set, get) => ({
  open: false,
  notice: null,
  ocrBusy: false,
  draggingOut: false,
  fileOver: false,
  media: blankMedia,
  pomo: { phase: "focus", running: false, endsAt: 0, left: 25 * 60_000 },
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
  pomoReset: () => set({ pomo: { phase: "focus", running: false, endsAt: 0, left: minutes("focus") } }),
  pomoTick: () => {
    const p = get().pomo;
    if (!p.running) return;
    const left = p.endsAt - Date.now();
    if (left > 0) return set({ pomo: { ...p, left } });
    const phase: Phase = p.phase === "focus" ? "break" : "focus";
    set({ pomo: { phase, running: false, endsAt: 0, left: minutes(phase) } });
    get().notify(
      phase === "break"
        ? { kind: "toast", icon: "timer", title: "Buen trabajo", detail: `Descanso de ${useData.getState().breakMin} min` }
        : { kind: "toast", icon: "timer", title: "Descanso terminado", detail: "¿Otra ronda?" },
      5000,
    );
  },
}));
