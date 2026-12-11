import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Music2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import { call } from "../lib/bridge";
import { useUi } from "../lib/store";
import { S, useSettings } from "../lib/settings";
import { fmtTime, mediaPosition, useAccent, useNow } from "../lib/hooks";
import { useLyrics, type Line } from "../lib/lyrics";

export function Music() {
  const m = useUi((s) => s.media);
  const setMedia = useUi((s) => s.setMedia);
  const now = useNow(250, m.playing);
  const pos = mediaPosition(m, now);
  const showLyrics = useSettings((s) => s.lyrics);
  const offset = useSettings((s) => s.lyricsOffset);
  const lines = useLyrics(m, showLyrics);
  const accent = useAccent(m.art);

  if (!m.has)
    return (
      <div className="empty">
        <Music2 size={26} />
        <p>Nada sonando</p>
        <span>Reproduce algo en Spotify, YouTube o cualquier reproductor</span>
      </div>
    );

  const cmd = (action: "toggle" | "next" | "prev") => {
    void call("media_command", { action });
    if (action === "toggle") setMedia({ ...m, playing: !m.playing, positionMs: pos, updatedAt: Date.now() });
  };
  const mode = (p: { shuffle?: boolean; repeat?: number }) => {
    void call("media_mode", p);
    setMedia({ ...m, ...p });
  };
  const seek = (ms: number) => {
    void call("media_seek", { ms });
    setMedia({ ...m, positionMs: ms, updatedAt: Date.now() });
  };

  return (
    <div className={"music" + (lines?.length ? " with-lyrics" : "")} style={{ "--accent": accent } as React.CSSProperties}>
      <div className="cover">
        {m.art ? (
          <>
            <img className="glow" src={m.art} />
            <img className="art" src={m.art} />
          </>
        ) : (
          <div className="art ph">
            <Music2 size={34} />
          </div>
        )}
      </div>
      <div className="track">
        <div>
          <div className="title">{m.title}</div>
          <div className="artist">{m.artist}</div>
        </div>
        <Scrubber pos={pos} dur={m.durationMs} onSeek={seek} />
        <div className="controls">
          <button
            className={"ctl sm" + (m.shuffle ? " on" : "")}
            disabled={m.shuffle == null}
            onClick={() => mode({ shuffle: !m.shuffle })}
            title="Aleatorio"
          >
            <Shuffle size={15} strokeWidth={2.4} />
          </button>
          <button className="ctl" onClick={() => cmd("prev")}>
            <SkipBack size={20} fill="currentColor" />
          </button>
          <button className="ctl big" onClick={() => cmd("toggle")}>
            {m.playing ? <Pause size={26} fill="currentColor" strokeWidth={0} /> : <Play size={26} fill="currentColor" strokeWidth={0} />}
          </button>
          <button className="ctl" onClick={() => cmd("next")}>
            <SkipForward size={20} fill="currentColor" />
          </button>
          <button
            className={"ctl sm" + (m.repeat ? " on" : "")}
            disabled={m.repeat == null}
            onClick={() => mode({ repeat: m.repeat === 2 ? 1 : m.repeat === 1 ? 0 : 2 })}
            title="Repetir"
          >
            {m.repeat === 1 ? <Repeat1 size={15} strokeWidth={2.4} /> : <Repeat size={15} strokeWidth={2.4} />}
          </button>
        </div>
        <VolumeBar />
      </div>
      {lines?.length ? <Lyrics lines={lines} pos={pos + offset} /> : null}
    </div>
  );
}

function VolumeBar() {
  const master = useUi((s) => s.volume);
  const app = useUi((s) => s.media.app ?? "");
  const [own, setOwn] = useState<{ value: number; muted: boolean } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setOwn(null);
    call<[number, boolean]>("volume_get").then((r) => r && useUi.getState().set({ volume: { value: r[0], muted: r[1] } }));
    if (app && S().appVolume) call<[number, boolean] | null>("app_volume_get", { app }).then((r) => r && setOwn({ value: r[0], muted: r[1] }));
  }, [app]);
  const vol = own ?? master;
  const apply = (value: number, muted = vol.muted && value === vol.value) => {
    if (own) {
      setOwn({ value, muted });
      void call("app_volume_set", { app, value, muted });
      return;
    }
    useUi.getState().set({ volume: { value, muted } });
    void call("volume_set", { value, muted });
  };
  const fromPointer = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    apply(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), false);
  };
  const v = vol.muted ? 0 : vol.value;
  const Icon = vol.muted || v === 0 ? VolumeX : v < 0.34 ? Volume : v < 0.67 ? Volume1 : Volume2;
  return (
    <div className="vol">
      <button className="vol-ic" onClick={() => apply(vol.value, !vol.muted)}>
        <Icon size={15} strokeWidth={2.3} />
      </button>
      <div
        className="vol-bar"
        ref={ref}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e);
        }}
        onPointerMove={(e) => e.buttons === 1 && fromPointer(e)}
        onWheel={(e) => apply(Math.min(1, Math.max(0, vol.value - Math.sign(e.deltaY) * 0.04)), false)}
      >
        <div className="fill" style={{ width: `${v * 100}%` }} />
      </div>
      <span className="vol-n">{Math.round(v * 100)}</span>
    </div>
  );
}

function Scrubber({ pos, dur, onSeek }: { pos: number; dur: number; onSeek: (ms: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const pct = dur ? Math.min(100, (pos / dur) * 100) : 0;
  return (
    <div className="scrub">
      <div
        className="bar"
        ref={ref}
        onPointerDown={(e) => {
          if (!dur) return;
          const r = ref.current!.getBoundingClientRect();
          onSeek(Math.round(((e.clientX - r.left) / r.width) * dur));
        }}
      >
        <div className="fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="times">
        <span>{fmtTime(pos)}</span>
        <span>-{fmtTime(Math.max(0, dur - pos))}</span>
      </div>
    </div>
  );
}

function Lyrics({ lines, pos }: { lines: Line[]; pos: number }) {
  let idx = -1;
  for (let i = 0; i < lines.length && lines[i].t <= pos; i++) idx = i;
  const box = useRef<HTMLDivElement>(null);
  const [y, setY] = useState(0);
  useLayoutEffect(() => {
    const el = box.current?.children[Math.max(idx, 0)] as HTMLElement | undefined;
    if (el) setY(-(el.offsetTop - 70));
  }, [idx]);
  return (
    <div className="lyrics">
      <motion.div ref={box} initial={false} animate={{ y }} transition={{ type: "spring", stiffness: 170, damping: 26 }}>
        {lines.map((l, i) => (
          <p key={i} className={i === idx ? "on" : i < idx ? "past" : ""}>
            {l.text || "♪"}
          </p>
        ))}
      </motion.div>
    </div>
  );
}
