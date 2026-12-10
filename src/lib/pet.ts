import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Pet = { hunger: number; fun: number; energy: number; at: number; touched: number; sleeping: boolean };
export type Mood = "happy" | "love" | "eating" | "playing" | "hungry" | "angry" | "tired" | "sleep" | "dance";

const H = 3_600_000;
const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function decay(p: Pet, now = Date.now()): Pet {
  const h = Math.max(0, (now - p.at) / H);
  return {
    ...p,
    at: now,
    hunger: clamp(p.hunger - h * (p.sleeping ? 2 : 5)),
    fun: clamp(p.fun - h * (p.sleeping ? 1 : 7)),
    energy: clamp(p.energy + h * (p.sleeping ? 18 : -4)),
  };
}

type React = { mood: Mood; until: number } | null;

type PetStore = {
  pet: Pet;
  react: React;
  feed: () => void;
  play: () => void;
  pat: () => void;
  sleep: () => void;
  tick: () => void;
};

const fresh = (): Pet => ({ hunger: 80, fun: 80, energy: 80, at: Date.now(), touched: Date.now(), sleeping: false });

export const usePet = create<PetStore>()(
  persist(
    (set, get) => {
      const act = (mood: Mood, ms: number, f: (p: Pet) => Partial<Pet>) => {
        const p = decay(get().pet);
        set({ pet: { ...p, ...f(p), touched: Date.now() }, react: { mood, until: Date.now() + ms } });
      };
      return {
        pet: fresh(),
        react: null,
        feed: () => act("eating", 1600, (p) => ({ hunger: clamp(p.hunger + 22), sleeping: false })),
        play: () => act("playing", 1400, (p) => (p.energy < 8 ? {} : { fun: clamp(p.fun + 18), energy: clamp(p.energy - 7), hunger: clamp(p.hunger - 3), sleeping: false })),
        pat: () => act("love", 1300, (p) => ({ fun: clamp(p.fun + 4), sleeping: false })),
        sleep: () => act("sleep", 0, (p) => ({ sleeping: !p.sleeping })),
        tick: () => {
          const p = decay(get().pet);
          set({ pet: p.sleeping && p.energy >= 100 ? { ...p, sleeping: false } : p, react: get().react && get().react!.until > Date.now() ? get().react : null });
        },
      };
    },
    { name: "isla-pet", partialize: (s) => ({ pet: s.pet }) },
  ),
);

export function moodOf(p: Pet, react: React, playing: boolean): Mood {
  if (react && react.until > Date.now() && react.mood !== "sleep") return react.mood;
  if (p.sleeping) return "sleep";
  if (p.hunger < 22) return "hungry";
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
  hungry: "Tiene hambre",
  angry: "Está enfadado: hazle caso",
  tired: "Tiene sueño",
  sleep: "Durmiendo…",
  dance: "Bailando tu música",
};
