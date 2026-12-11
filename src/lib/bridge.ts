import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { mockCall } from "./mock";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export type Media = {
  has: boolean;
  title: string;
  artist: string;
  album: string;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  updatedAt: number;
  art: string | null;
  shuffle?: boolean | null;
  repeat?: number | null;
  app?: string;
};

export type HudEvent =
  | { kind: "volume" | "brightness"; value: number; muted: boolean }
  | { kind: "caps"; on: boolean };

export type Popup =
  | { kind: "bluetooth"; name: string; device: string; connected: boolean }
  | { kind: "wifi"; ssid: string | null; connected: boolean }
  | { kind: "power"; plugged: boolean; percent: number; low: boolean }
  | { kind: "pad-low"; name: string; percent: number };

export type Controller = { connected: boolean; name?: string; percent?: number | null; charging?: boolean };

export type WinNotification = { app: string; title: string; body: string };

export type Monitor = { name: string; width: number; height: number; x: number; y: number; scale: number; primary: boolean };

export type Battery = {
  hasBattery: boolean;
  percent: number;
  charging: boolean;
  plugged: boolean;
  secsLeft: number | null;
};

export type DropEvent = { type: "enter" | "over" | "drop" | "leave"; paths?: string[] };

type Handler = (payload: unknown) => void;
const bus = new Map<string, Set<Handler>>();

export function on<T>(event: string, handler: (payload: T) => void): () => void {
  const set = bus.get(event) ?? new Set<Handler>();
  bus.set(event, set);
  set.add(handler as Handler);
  const p = isTauri ? listen<T>(event, (e) => handler(e.payload)) : null;
  return () => {
    set.delete(handler as Handler);
    void p?.then((f) => f());
  };
}

export function emitLocal(event: string, payload: unknown) {
  bus.get(event)?.forEach((h) => h(payload));
}

export function call<T = void>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  return isTauri ? invoke<T>(cmd, args) : (mockCall(cmd, args) as Promise<T>);
}

export async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const text = isTauri ? await invoke<string | null>("http_get", { url }) : await fetch(url).then((r) => (r.ok ? r.text() : null));
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

export async function fetchText(url: string): Promise<string | null> {
  try {
    return isTauri ? await invoke<string | null>("http_get", { url }) : await fetch(url).then((r) => (r.ok ? r.text() : null));
  } catch {
    return null;
  }
}
