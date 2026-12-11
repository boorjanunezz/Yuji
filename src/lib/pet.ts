import { create } from "zustand";
import { persist } from "zustand/middleware";
import { todayKey } from "./store";

export type Pet = {
  hunger: number;
  fun: number;
  energy: number;
  clean: number;
  at: number;
  touched: number;
  sleeping: boolean;
  xp: number;
};
export type Mood = "happy" | "love" | "eating" | "playing" | "bath" | "hungry" | "angry" | "dirty" | "tired" | "sleep" | "dance";
export type Kind = "color" | "hat" | "acc" | "eyes" | "room";
export type Look = { name: string; color: string; hat: string; acc: string; eyes: string; room: string };
export type Item = { id: string; kind: Kind; label: string; price: number; emoji?: string };
export type Food = { id: string; emoji: string; label: string; price: number; hunger: number; fun?: number; energy?: number };
export type GameId = "catch" | "jump";

const H = 3_600_000;
const clamp = (v: number) => Math.max(0, Math.min(100, v));

export const PASTEL = ["#f5f5f7", "#ffb3c7", "#ffc89a", "#fff1a8", "#a8f0d1", "#a8d8ff", "#cdb8ff", "#b8b8c0"];
export const VIVID = ["#ff453a", "#ff9f0a", "#ffd60a", "#30d158", "#00c7be", "#0a84ff", "#5e5ce6", "#bf5af2", "#ff375f", "#8e5a3c", "#3a3a3c", "#1c1c1e"];
export const SPECIAL: Record<string, { label: string; stops: string[]; price: number }> = {
  "g-galaxy": { label: "Galaxia", stops: ["#2b1055", "#7597de", "#d36ba6"], price: 300 },
  "g-gold": { label: "Oro", stops: ["#fff3b0", "#ffd60a", "#c98a00"], price: 400 },
  "g-rainbow": { label: "Arcoíris", stops: ["#ff453a", "#ffd60a", "#30d158", "#0a84ff", "#bf5af2"], price: 500 },
  "g-lava": { label: "Lava", stops: ["#ffd60a", "#ff453a", "#5c0a0a"], price: 350 },
  "g-ocean": { label: "Océano", stops: ["#a8f0ff", "#0a84ff", "#002a6b"], price: 250 },
  "g-mint": { label: "Menta", stops: ["#e6fff5", "#30d158", "#007a52"], price: 200 },
};

export const HATS: Item[] = [
  { id: "none", kind: "hat", label: "Nada", price: 0 },
  { id: "cap", kind: "hat", label: "Gorra", price: 40, emoji: "🧢" },
  { id: "beanie", kind: "hat", label: "Gorro", price: 40, emoji: "🧶" },
  { id: "flower", kind: "hat", label: "Flor", price: 30, emoji: "🌸" },
  { id: "headphones", kind: "hat", label: "Cascos", price: 80, emoji: "🎧" },
  { id: "party", kind: "hat", label: "Fiesta", price: 60, emoji: "🥳" },
  { id: "chef", kind: "hat", label: "Chef", price: 90, emoji: "👨‍🍳" },
  { id: "tophat", kind: "hat", label: "Chistera", price: 120, emoji: "🎩" },
  { id: "horns", kind: "hat", label: "Cuernos", price: 140, emoji: "😈" },
  { id: "wizard", kind: "hat", label: "Mago", price: 180, emoji: "🧙" },
  { id: "halo", kind: "hat", label: "Aureola", price: 200, emoji: "😇" },
  { id: "crown", kind: "hat", label: "Corona", price: 350, emoji: "👑" },
];
export const ACCS: Item[] = [
  { id: "none", kind: "acc", label: "Nada", price: 0 },
  { id: "bowtie", kind: "acc", label: "Pajarita", price: 30, emoji: "🎀" },
  { id: "scarf", kind: "acc", label: "Bufanda", price: 40, emoji: "🧣" },
  { id: "mustache", kind: "acc", label: "Bigote", price: 50, emoji: "🥸" },
  { id: "glasses", kind: "acc", label: "Gafas de sol", price: 90, emoji: "🕶️" },
  { id: "nerd", kind: "acc", label: "Gafas", price: 60, emoji: "🤓" },
  { id: "hearts", kind: "acc", label: "Gafas corazón", price: 120, emoji: "😍" },
  { id: "monocle", kind: "acc", label: "Monóculo", price: 150, emoji: "🧐" },
];
export const EYES: Item[] = [
  { id: "normal", kind: "eyes", label: "Normales", price: 0 },
  { id: "dots", kind: "eyes", label: "Puntitos", price: 20 },
  { id: "big", kind: "eyes", label: "Brillantes", price: 60 },
  { id: "cat", kind: "eyes", label: "Gato", price: 80 },
  { id: "star", kind: "eyes", label: "Estrellas", price: 150 },
];
export const ROOMS: Item[] = [
  { id: "none", kind: "room", label: "Sin fondo", price: 0 },
  { id: "bedroom", kind: "room", label: "Habitación", price: 60, emoji: "🛏️" },
  { id: "beach", kind: "room", label: "Playa", price: 90, emoji: "🏖️" },
  { id: "forest", kind: "room", label: "Bosque", price: 90, emoji: "🌲" },
  { id: "night", kind: "room", label: "Noche", price: 120, emoji: "🌙" },
  { id: "space", kind: "room", label: "Espacio", price: 200, emoji: "🪐" },
  { id: "arcade", kind: "room", label: "Arcade", price: 250, emoji: "🕹️" },
];
export const COLOR_ITEMS: Item[] = [
  ...PASTEL.map((c) => ({ id: c, kind: "color" as const, label: "Pastel", price: 0 })),
  ...VIVID.map((c) => ({ id: c, kind: "color" as const, label: "Intenso", price: c === "#1c1c1e" || c === "#3a3a3c" ? 80 : 50 })),
  ...Object.entries(SPECIAL).map(([id, s]) => ({ id, kind: "color" as const, label: s.label, price: s.price })),
];

export const FOODS: Food[] = [
  { id: "apple", emoji: "🍎", label: "Manzana", price: 5, hunger: 14 },
  { id: "banana", emoji: "🍌", label: "Plátano", price: 6, hunger: 16, energy: 4 },
  { id: "soda", emoji: "🥤", label: "Refresco", price: 8, hunger: 6, energy: 14 },
  { id: "donut", emoji: "🍩", label: "Dónut", price: 10, hunger: 18, fun: 10 },
  { id: "pizza", emoji: "🍕", label: "Pizza", price: 16, hunger: 34, fun: 6 },
  { id: "burger", emoji: "🍔", label: "Hamburguesa", price: 20, hunger: 44 },
  { id: "sushi", emoji: "🍣", label: "Sushi", price: 26, hunger: 50, energy: 6 },
  { id: "cake", emoji: "🍰", label: "Tarta", price: 30, hunger: 36, fun: 22 },
];

export const level = (xp: number) => Math.floor(Math.sqrt(xp / 25)) + 1;
export const levelXp = (lv: number) => (lv - 1) ** 2 * 25;

export function ink(color: string) {
  if (color.startsWith("g-")) return color === "g-galaxy" || color === "g-ocean" || color === "g-lava" ? "#fff" : "#000";
  const n = parseInt(color.slice(1), 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l < 0.5 ? "#fff" : "#000";
}

export function decay(p: Pet, now = Date.now()): Pet {
  const h = Math.max(0, (now - p.at) / H);
  return {
    ...p,
    at: now,
    hunger: clamp(p.hunger - h * (p.sleeping ? 2 : 5)),
    fun: clamp(p.fun - h * (p.sleeping ? 1 : 6)),
    energy: clamp(p.energy + h * (p.sleeping ? 18 : -4)),
    clean: clamp(p.clean - h * 3),
  };
}

type React = { mood: Mood; until: number; fx?: string } | null;

type PetStore = {
  pet: Pet;
  look: Look;
  coins: number;
  owned: string[];
  best: Record<GameId, number>;
  bonusDay: string;
  nagAt: number;
  react: React;
  setLook: (l: Partial<Look>) => void;
  buy: (it: Item) => boolean;
  eat: (f: Food) => boolean;
  bath: () => void;
  pat: () => void;
  sleep: () => void;
  played: (g: GameId, score: number) => number;
  claimBonus: () => number;
  tick: () => void;
};

const fresh = (): Pet => ({ hunger: 80, fun: 80, energy: 80, clean: 90, at: Date.now(), touched: Date.now(), sleeping: false, xp: 0 });
export const key = (it: { kind: Kind; id: string }) => `${it.kind}:${it.id}`;

export const usePet = create<PetStore>()(
  persist(
    (set, get) => {
      const act = (mood: Mood, ms: number, f: (p: Pet) => Partial<Pet>, fx?: string) => {
        const p = decay(get().pet);
        const next = { ...p, ...f(p), touched: Date.now() };
        const up = level(next.xp) > level(p.xp);
        set({ pet: next, react: { mood, until: Date.now() + ms, fx }, coins: get().coins + (up ? 25 : 0) });
      };
      return {
        pet: fresh(),
        look: { name: "Isla", color: PASTEL[0], hat: "none", acc: "none", eyes: "normal", room: "none" },
        coins: 60,
        owned: [],
        best: { catch: 0, jump: 0 },
        bonusDay: "",
        nagAt: 0,
        react: null,
        setLook: (l) => set({ look: { ...get().look, ...l } }),
        buy: (it) => {
          const k = key(it);
          if (it.price === 0 || get().owned.includes(k)) return true;
          if (get().coins < it.price) return false;
          set({ coins: get().coins - it.price, owned: [...get().owned, k] });
          return true;
        },
        eat: (f) => {
          if (get().coins < f.price) return false;
          set({ coins: get().coins - f.price });
          act("eating", 1600, (p) => ({ hunger: clamp(p.hunger + f.hunger), fun: clamp(p.fun + (f.fun ?? 0)), energy: clamp(p.energy + (f.energy ?? 0)), sleeping: false, xp: p.xp + 4 }), f.emoji);
          return true;
        },
        bath: () => act("bath", 2200, (p) => ({ clean: 100, sleeping: false, xp: p.xp + 3 }), "🫧"),
        pat: () => act("love", 1300, (p) => ({ fun: clamp(p.fun + 3), sleeping: false, xp: p.xp + 1 }), "💕"),
        sleep: () => act("sleep", 0, (p) => ({ sleeping: !p.sleeping })),
        played: (g, score) => {
          const coins = Math.max(1, Math.round(score));
          set({ coins: get().coins + coins, best: { ...get().best, [g]: Math.max(get().best[g], score) } });
          act("playing", 1400, (p) => ({ fun: clamp(p.fun + 12 + Math.min(20, score / 3)), energy: clamp(p.energy - 8), hunger: clamp(p.hunger - 4), xp: p.xp + 6 + Math.round(score / 4) }), "⭐");
          return coins;
        },
        claimBonus: () => {
          if (get().bonusDay === todayKey()) return 0;
          const n = 20 + level(get().pet.xp) * 2;
          set({ bonusDay: todayKey(), coins: get().coins + n });
          return n;
        },
        tick: () => {
          const p = decay(get().pet);
          const r = get().react;
          set({ pet: p.sleeping && p.energy >= 100 ? { ...p, sleeping: false } : p, react: r && r.until > Date.now() ? r : null });
        },
      };
    },
    {
      name: "isla-pet",
      partialize: (s) => ({ pet: s.pet, look: s.look, coins: s.coins, owned: s.owned, best: s.best, bonusDay: s.bonusDay, nagAt: s.nagAt }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PetStore>;
        const legacy = p.look ? [`hat:${p.look.hat}`, `acc:${p.look.acc}`, `color:${p.look.color}`] : [];
        return {
          ...current,
          ...p,
          pet: { ...current.pet, ...p.pet },
          look: { ...current.look, ...p.look },
          owned: [...new Set([...(p.owned ?? []), ...legacy])],
          best: { ...current.best, ...p.best },
        };
      },
    },
  ),
);

export function moodOf(p: Pet, react: React, playing: boolean): Mood {
  if (react && react.until > Date.now() && react.mood !== "sleep") return react.mood;
  if (p.sleeping) return "sleep";
  if (p.hunger < 22) return "hungry";
  if (p.clean < 22) return "dirty";
  if (p.fun < 22 || Date.now() - p.touched > 4 * H) return "angry";
  if (p.energy < 18) return "tired";
  if (playing) return "dance";
  return "happy";
}

export const MOOD_TEXT: Record<Mood, string> = {
  happy: "Está contento",
  love: "¡Le encanta!",
  eating: "Ñam ñam…",
  playing: "¡Qué divertido!",
  bath: "Splash splash…",
  hungry: "Tiene hambre",
  dirty: "Necesita un baño",
  angry: "Está enfadado: hazle caso",
  tired: "Tiene sueño",
  sleep: "Durmiendo…",
  dance: "Bailando tu música",
};
