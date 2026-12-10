import type { Mood } from "../lib/pet";

export function PetFace({ mood, size = 26 }: { mood: Mood; size?: number }) {
  const closedHappy = mood === "love" || mood === "playing";
  const closed = mood === "sleep";
  const open = !closed && !closedHappy;
  return (
    <svg className={"pet-face m-" + mood} viewBox="0 0 26 20" width={size} height={(size * 20) / 26}>
      <path className="body" d="M3 15.5C3 9 7.4 4 13 4s10 5 10 11.5c0 1.6-1.3 2.5-2.8 2.5H5.8C4.3 18 3 17.1 3 15.5Z" />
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
    </svg>
  );
}
