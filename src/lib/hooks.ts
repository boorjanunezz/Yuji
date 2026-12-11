import { useSettings } from "./settings";
import { useEffect, useState } from "react";
import type { Media } from "./bridge";

export function useNow(ms: number, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return now;
}

export function mediaPosition(m: Media, now: number) {
  const p = m.playing ? m.positionMs + (now - m.updatedAt) : m.positionMs;
  return Math.max(0, m.durationMs ? Math.min(p, m.durationMs) : p);
}

export const fmtTime = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const fmtClock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function useAlbumAccent(src: string | null) {
  const [c, setC] = useState("rgb(255,255,255)");
  useEffect(() => {
    if (!src) return setC("rgb(255,255,255)");
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 24;
      const ctx = cv.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, 24, 24);
      const d = ctx.getImageData(0, 0, 24, 24).data;
      let r = 0, g = 0, b = 0, w = 0;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]);
        const mn = Math.min(d[i], d[i + 1], d[i + 2]);
        const k = ((mx - mn) / 255) ** 2 * (mx / 255) + 0.01;
        r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k;
      }
      r /= w; g /= w; b /= w;
      const s = 235 / Math.max(r, g, b, 1);
      setC(`rgb(${Math.round(r * s)},${Math.round(g * s)},${Math.round(b * s)})`);
    };
    img.src = src;
  }, [src]);
  return c;
}

export function useAccent(src: string | null) {
  const fixed = useSettings((s) => s.accent);
  const album = useAlbumAccent(fixed === "auto" ? src : null);
  return fixed === "auto" ? album : fixed;
}
