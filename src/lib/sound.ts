import { S } from "./settings";

let ctx: AudioContext | null = null;

export function chime(kind: "soft" | "done" = "soft") {
  if (!S().sounds) return;
  ctx ??= new AudioContext();
  const notes = kind === "done" ? [784, 988, 1319] : [880, 1175];
  notes.forEach((f, i) => {
    const t = ctx!.currentTime + i * 0.13;
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g).connect(ctx!.destination);
    o.start(t);
    o.stop(t + 1);
  });
}
