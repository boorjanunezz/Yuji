import { usePet, type Acc, type Hat, type Mood } from "../lib/pet";

function HatSvg({ hat }: { hat: Hat }) {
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
    default:
      return null;
  }
}

function AccSvg({ acc }: { acc: Acc }) {
  switch (acc) {
    case "glasses":
      return (
        <g fill="#111">
          <rect x="7.4" y="9.6" width="4.6" height="3.3" rx="1.4" />
          <rect x="14" y="9.6" width="4.6" height="3.3" rx="1.4" />
          <rect x="11.6" y="10.4" width="2.8" height=".8" />
        </g>
      );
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

export function PetFace({ mood, size = 26, look }: { mood: Mood; size?: number; look?: { color: string; hat: Hat; acc: Acc } }) {
  const stored = usePet((s) => s.look);
  const l = look ?? stored;
  const closedHappy = mood === "love" || mood === "playing";
  const closed = mood === "sleep";
  const open = !closed && !closedHappy;
  return (
    <svg className={"pet-face m-" + mood} viewBox="0 -5 26 25" width={size} height={(size * 25) / 26}>
      <path className="body" style={{ fill: l.color }} d="M3 15.5C3 9 7.4 4 13 4s10 5 10 11.5c0 1.6-1.3 2.5-2.8 2.5H5.8C4.3 18 3 17.1 3 15.5Z" />
      {open && (
        <g className={"eyes" + (mood === "tired" ? " half" : "")}>
          <ellipse cx="9.6" cy="11.2" rx="1.35" ry="1.9" />
          <ellipse cx="16.4" cy="11.2" rx="1.35" ry="1.9" />
        </g>
      )}
      {closed && <path className="line" d="M8.2 11.6q1.4 1 2.8 0M15 11.6q1.4 1 2.8 0" />}
      {closedHappy && <path className="line" d="M8.2 11.9q1.4-1.7 2.8 0M15 11.9q1.4-1.7 2.8 0" />}
      {mood === "angry" && <path className="line brow" d="M7.6 8.4l3.2 1.3M18.4 8.4l-3.2 1.3" />}
      {mood === "hungry" && <path className="line brow" d="M8 9.6l2.6-1M18 9.6l-2.6-1" />}
      {mood === "angry" && <path className="line" d="M11.4 15.1h3.2" />}
      {mood === "hungry" && <path className="line" d="M11.2 15.4q1.8-1.3 3.6 0" />}
      {(mood === "happy" || mood === "dance" || mood === "love" || mood === "playing") && <path className="line" d="M11.4 14.3q1.6 1.2 3.2 0" />}
      {mood === "eating" && <ellipse className="mouth" cx="13" cy="14.6" rx="1.5" ry="1.2" />}
      {mood !== "angry" && (
        <>
          <ellipse className="cheek" cx="7.4" cy="14.2" rx="1.3" ry=".75" />
          <ellipse className="cheek" cx="18.6" cy="14.2" rx="1.3" ry=".75" />
        </>
      )}
      <AccSvg acc={l.acc} />
      <HatSvg hat={l.hat} />
    </svg>
  );
}
