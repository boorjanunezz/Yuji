import { useUi } from "../lib/store";

export function Mascot() {
  const playing = useUi((s) => s.media.playing && s.media.has);
  const h = new Date().getHours();
  const asleep = !playing && (h >= 23 || h < 7);
  return (
    <span className={"mascot" + (playing ? " dance" : "") + (asleep ? " sleep" : "")}>
      <svg viewBox="0 0 26 20" width="26" height="20">
        <path className="body" d="M3 15.5C3 9 7.4 4 13 4s10 5 10 11.5c0 1.6-1.3 2.5-2.8 2.5H5.8C4.3 18 3 17.1 3 15.5Z" />
        <g className="eyes">
          <ellipse cx="9.6" cy="11.2" rx="1.35" ry="1.9" />
          <ellipse cx="16.4" cy="11.2" rx="1.35" ry="1.9" />
        </g>
        <path className="closed" d="M8.2 11.6q1.4 1 2.8 0M15 11.6q1.4 1 2.8 0" />
        <ellipse className="cheek" cx="7.4" cy="14.2" rx="1.3" ry=".75" />
        <ellipse className="cheek" cx="18.6" cy="14.2" rx="1.3" ry=".75" />
      </svg>
      {asleep && <i className="zz">z</i>}
    </span>
  );
}
