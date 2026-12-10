import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Music2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { call } from "../lib/bridge";
import { useUi } from "../lib/store";
import { useSettings } from "../lib/settings";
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
          <button className="ctl" onClick={() => cmd("prev")}>
            <SkipBack size={20} fill="currentColor" />
          </button>
          <button className="ctl big" onClick={() => cmd("toggle")}>
            {m.playing ? <Pause size={26} fill="currentColor" strokeWidth={0} /> : <Play size={26} fill="currentColor" strokeWidth={0} />}
          </button>
          <button className="ctl" onClick={() => cmd("next")}>
            <SkipForward size={20} fill="currentColor" />
          </button>
        </div>
      </div>
      {lines?.length ? <Lyrics lines={lines} pos={pos + offset} /> : null}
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
