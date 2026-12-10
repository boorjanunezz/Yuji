import { useEffect, useState } from "react";
import { fetchJson, isTauri, type Media } from "./bridge";
import { demoLyrics } from "./mock";

export type Line = { t: number; text: string };
type Hit = { syncedLyrics: string | null; duration: number };

const cache = new Map<string, Line[] | null>();
const STAMP = /\[(\d+):(\d+(?:[.:]\d+)?)\]/g;

function parse(lrc: string): Line[] {
  const out: Line[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(STAMP)];
    if (!stamps.length) continue;
    const last = stamps[stamps.length - 1];
    const text = raw.slice(last.index! + last[0].length).trim();
    for (const s of stamps) out.push({ t: (+s[1] * 60 + parseFloat(s[2].replace(":", "."))) * 1000, text });
  }
  return out.sort((a, b) => a.t - b.t);
}

const clean = (s: string) =>
  s
    .replace(/\s*[([][^)\]]*[)\]]/g, "")
    .replace(/\s+-\s+.*(remaster|version|versión|live|edit|mix|mono|stereo).*$/i, "")
    .trim();

async function search(track: string, artist: string, durationMs: number) {
  const q = new URLSearchParams({ track_name: track, artist_name: artist });
  const hits = await fetchJson<Hit[]>(`https://lrclib.net/api/search?${q}`);
  const synced = (hits ?? []).filter((h) => h.syncedLyrics);
  if (!synced.length) return null;
  const target = durationMs / 1000;
  synced.sort((a, b) => Math.abs(a.duration - target) - Math.abs(b.duration - target));
  return synced[0].syncedLyrics;
}

async function load(m: Media): Promise<Line[] | null> {
  if (!isTauri) return m.title === "Paper Sky" ? parse(demoLyrics) : null;
  const tries: [string, string][] = [[m.title, m.artist], [clean(m.title), m.artist]];
  const dash = m.title.split(" - ");
  if (dash.length === 2) tries.push([clean(dash[1]), dash[0]]);
  for (const [t, a] of tries) {
    const lrc = await search(t, a, m.durationMs);
    if (lrc) return parse(lrc);
  }
  return null;
}

export function useLyrics(m: Media, enabled = true) {
  const key = m.has && enabled ? `${m.artist}\n${m.title}` : "";
  const [lines, setLines] = useState<Line[] | null>(() => cache.get(key) ?? null);
  useEffect(() => {
    if (!key) return setLines(null);
    if (cache.has(key)) return setLines(cache.get(key)!);
    setLines(null);
    let alive = true;
    load(m).then((l) => {
      cache.set(key, l);
      if (alive) setLines(l);
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return lines;
}
