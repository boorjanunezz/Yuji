import { useId } from "react";
import { ink, SPECIAL, usePet, type Look, type Mood } from "../lib/pet";

type Parts = Pick<Look, "color" | "hat" | "acc" | "eyes">;

function Hat({ hat }: { hat: string }) {
  switch (hat) {
    case "cap":
      return (
        <g>
          <path d="M6.2 7.6C6.6 3.4 9.4 1.2 13 1.2s6.4 2.2 6.8 6.4Z" fill="#ff453a" />
          <path d="M17.5 6.6h6.6q1 0 .6 .9-.3.7-1.3.7h-6Z" fill="#d70015" />
          <circle cx="13" cy="1.4" r=".8" fill="#d70015" />
        </g>
      );
    case "crown":
      return <path d="M7.6 6.2 8.2 -.4 10.9 2.6 13 -1.6 15.1 2.6 17.8 -.4 18.4 6.2Z" fill="#ffd60a" stroke="#c9a400" strokeWidth=".5" strokeLinejoin="round" />;
    case "tophat":
      return (
        <g fill="#1c1c1e">
          <rect x="6" y="4.6" width="14" height="1.8" rx=".9" />
          <rect x="8.6" y="-3.6" width="8.8" height="8.6" rx="1" />
          <rect x="8.6" y="2.4" width="8.8" height="1.4" fill="#ff375f" />
        </g>
      );
    case "beanie":
      return (
        <g>
          <path d="M5.8 7.4C5.8 2.8 9 .4 13 .4s7.2 2.4 7.2 7Z" fill="#5e5ce6" />
          <rect x="5.4" y="5.6" width="15.2" height="2.4" rx="1.2" fill="#7d7aff" />
          <circle cx="13" cy="-.4" r="1.8" fill="#f5f5f7" />
        </g>
      );
    case "flower":
      return (
        <g transform="translate(18.6 4.6)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-1.5" rx="1.1" ry="1.6" fill="#ff9fc4" transform={`rotate(${a})`} />
          ))}
          <circle r=".9" fill="#ffd60a" />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path d="M4.6 11C4.6 3.4 21.4 3.4 21.4 11" fill="none" stroke="#2c2c2e" strokeWidth="1.4" />
          <rect x="2.4" y="9.4" width="3.2" height="5" rx="1.4" fill="#2c2c2e" />
          <rect x="20.4" y="9.4" width="3.2" height="5" rx="1.4" fill="#2c2c2e" />
        </g>
      );
    case "party":
      return (
        <g>
          <path d="M10.2 5.4 13 -4.4 15.8 5.4Z" fill="#64d2ff" />
          <path d="M11.4 1.2 14.6 .8M10.8 3.4 15.2 3" stroke="#ff375f" strokeWidth=".9" />
          <circle cx="13" cy="-4.6" r="1.1" fill="#ffd60a" />
        </g>
      );
    case "chef":
      return (
        <g fill="#fff" stroke="#d1d1d6" strokeWidth=".4">
          <rect x="8.4" y="2.6" width="9.2" height="3.4" rx=".6" />
          <circle cx="9.6" cy="1" r="2.4" />
          <circle cx="13" cy="-.2" r="2.8" />
          <circle cx="16.4" cy="1" r="2.4" />
        </g>
      );
    case "horns":
      return (
        <g fill="#ff453a">
          <path d="M7.4 7.2C6 4.6 6.4 1.6 7.4 .2c.4 2 1.6 3.4 3.4 4.6Z" />
          <path d="M18.6 7.2c1.4-2.6 1-5.6 0-7-.4 2-1.6 3.4-3.4 4.6Z" />
        </g>
      );
    case "wizard":
      return (
        <g>
          <path d="M5.4 6.4h15.2L16 4.4 13.8 -5 9.6 4.4Z" fill="#5e5ce6" />
          <rect x="5" y="5.2" width="16" height="1.8" rx=".9" fill="#3634a3" />
          <path d="m12.6 -.6.5 1 1.1.2-.8.7.2 1.1-1-.5-1 .5.2-1.1-.8-.7 1.1-.2Z" fill="#ffd60a" />
        </g>
      );
    case "halo":
      return <ellipse cx="13" cy="0.6" rx="5.6" ry="1.5" fill="none" stroke="#ffd60a" strokeWidth="1.1" className="halo" />;
    default:
      return null;
  }
}

function Acc({ acc }: { acc: string }) {
  switch (acc) {
    case "glasses":
      return (
        <g fill="#111">
          <rect x="7.4" y="9.6" width="4.6" height="3.3" rx="1.4" />
          <rect x="14" y="9.6" width="4.6" height="3.3" rx="1.4" />
          <rect x="11.6" y="10.4" width="2.8" height=".8" />
        </g>
      );
    case "nerd":
      return (
        <g fill="none" stroke="#1c1c1e" strokeWidth=".7">
          <circle cx="9.6" cy="11.2" r="2.3" />
          <circle cx="16.4" cy="11.2" r="2.3" />
          <path d="M11.9 11h2.2" />
        </g>
      );
    case "hearts":
      return (
        <g fill="#ff375f">
          <path d="M9.6 13.3 7.6 11.3a1.2 1.2 0 0 1 2-1.4 1.2 1.2 0 0 1 2 1.4Z" />
          <path d="M16.4 13.3 14.4 11.3a1.2 1.2 0 0 1 2-1.4 1.2 1.2 0 0 1 2 1.4Z" />
          <path d="M11.4 10.9h3.2" stroke="#ff375f" strokeWidth=".6" />
        </g>
      );
    case "monocle":
      return (
        <g fill="none" stroke="#c9a400" strokeWidth=".6">
          <circle cx="16.4" cy="11.2" r="2.4" />
          <path d="M18.6 12.4q1.2 2.4.4 5" />
        </g>
      );
    case "mustache":
      return <path d="M13 13.9c-1-1.1-3-1-3.9.4.9-.2 1.6 0 2 .4.6.5 1.4.4 1.9-.1.5.5 1.3.6 1.9.1.4-.4 1.1-.6 2-.4-.9-1.4-2.9-1.5-3.9-.4Z" fill="#3a2a1e" />;
    case "bowtie":
      return (
        <g fill="#ff375f">
          <path d="M10.2 16 13 17.2 10.2 18.4Z M15.8 16 13 17.2 15.8 18.4Z" />
          <circle cx="13" cy="17.2" r=".9" />
        </g>
      );
    case "scarf":
      return (
        <g fill="#ff9f0a">
          <rect x="4.4" y="15.6" width="17.2" height="2.4" rx="1.2" />
          <rect x="16.4" y="16.6" width="2.4" height="3.2" rx="1" />
        </g>
      );
    default:
      return null;
  }
}

function Eyes({ style, mood, c }: { style: string; mood: Mood; c: string }) {
  const half = mood === "tired";
  if (style === "dots")
    return (
      <g fill={c} className={"eyes" + (half ? " half" : "")}>
        <circle cx="9.6" cy="11.4" r=".95" />
        <circle cx="16.4" cy="11.4" r=".95" />
      </g>
    );
  if (style === "big")
    return (
      <g className={"eyes" + (half ? " half" : "")}>
        <ellipse cx="9.4" cy="11" rx="1.9" ry="2.4" fill={c} />
        <ellipse cx="16.6" cy="11" rx="1.9" ry="2.4" fill={c} />
        <circle cx="10" cy="10.1" r=".7" fill="#fff" />
        <circle cx="17.2" cy="10.1" r=".7" fill="#fff" />
      </g>
    );
  if (style === "cat")
    return (
      <g className={"eyes" + (half ? " half" : "")}>
        <ellipse cx="9.6" cy="11.2" rx="1.6" ry="2" fill="#9be15d" />
        <ellipse cx="16.4" cy="11.2" rx="1.6" ry="2" fill="#9be15d" />
        <ellipse cx="9.6" cy="11.2" rx=".45" ry="1.7" fill="#111" />
        <ellipse cx="16.4" cy="11.2" rx=".45" ry="1.7" fill="#111" />
      </g>
    );
  if (style === "star")
    return (
      <g fill="#ffd60a" stroke={c} strokeWidth=".3" className={"eyes" + (half ? " half" : "")}>
        <path d="m9.6 9 .6 1.4 1.5.1-1.2 1 .4 1.5-1.3-.8-1.3.8.4-1.5-1.2-1 1.5-.1Z" />
        <path d="m16.4 9 .6 1.4 1.5.1-1.2 1 .4 1.5-1.3-.8-1.3.8.4-1.5-1.2-1 1.5-.1Z" />
      </g>
    );
  return (
    <g fill={c} className={"eyes" + (half ? " half" : "")}>
      <ellipse cx="9.6" cy="11.2" rx="1.35" ry="1.9" />
      <ellipse cx="16.4" cy="11.2" rx="1.35" ry="1.9" />
    </g>
  );
}

export function PetFace({ mood, size = 26, look }: { mood: Mood; size?: number; look?: Partial<Parts> }) {
  const stored = usePet((s) => s.look);
  const l = { ...stored, ...look };
  const gid = useId().replace(/:/g, "");
  const grad = SPECIAL[l.color];
  const fill = grad ? `url(#${gid})` : l.color;
  const c = ink(l.color);
  const closedHappy = mood === "love" || mood === "playing" || mood === "bath";
  const closed = mood === "sleep";
  const open = !closed && !closedHappy;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={"pet-face m-" + mood} viewBox="0 -5 26 25" width={size} height={(size * 25) / 26}>
      {grad && (
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            {grad.stops.map((s, i) => (
              <stop key={i} offset={i / (grad.stops.length - 1)} stopColor={s} />
            ))}
          </linearGradient>
        </defs>
      )}
      <path className="body" fill={fill} d="M3 15.5C3 9 7.4 4 13 4s10 5 10 11.5c0 1.6-1.3 2.5-2.8 2.5H5.8C4.3 18 3 17.1 3 15.5Z" />
      <g stroke={c} fill="none" strokeWidth="1.3" strokeLinecap="round">
        {closed && <path d="M8.2 11.6q1.4 1 2.8 0M15 11.6q1.4 1 2.8 0" />}
        {closedHappy && <path d="M8.2 11.9q1.4-1.7 2.8 0M15 11.9q1.4-1.7 2.8 0" />}
        {mood === "angry" && <path d="M7.6 8.4l3.2 1.3M18.4 8.4l-3.2 1.3M11.4 15.1h3.2" />}
        {(mood === "hungry" || mood === "dirty") && <path d="M8 9.6l2.6-1M18 9.6l-2.6-1M11.2 15.4q1.8-1.3 3.6 0" />}
        {(mood === "happy" || mood === "dance" || mood === "love" || mood === "playing" || mood === "bath") && <path d="M11.4 14.3q1.6 1.2 3.2 0" />}
      </g>
      {open && <Eyes style={l.eyes} mood={mood} c={c} />}
      {mood === "eating" && <ellipse className="mouth" cx="13" cy="14.6" rx="1.5" ry="1.2" fill={c} />}
      {mood !== "angry" && (
        <>
          <ellipse className="cheek" cx="7.4" cy="14.2" rx="1.3" ry=".75" />
          <ellipse className="cheek" cx="18.6" cy="14.2" rx="1.3" ry=".75" />
        </>
      )}
      {mood === "dirty" && (
        <g className="stink" fill="none" stroke="#8bc34a" strokeWidth=".7" strokeLinecap="round">
          <path d="M2 8q1-1 0-2t0-2" />
          <path d="M24 8q1-1 0-2t0-2" />
          <circle cx="6" cy="16.6" r=".9" fill="#6d5c3d" stroke="none" />
          <circle cx="19.4" cy="15.6" r=".7" fill="#6d5c3d" stroke="none" />
        </g>
      )}
      <Acc acc={l.acc} />
      <Hat hat={l.hat} />
    </svg>
  );
}
