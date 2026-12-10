import type { Battery, Media } from "./bridge";

const art =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9a5a"/><stop offset=".55" stop-color="#e0457b"/><stop offset="1" stop-color="#3b2a8f"/></linearGradient></defs>
<rect width="300" height="300" fill="url(#g)"/><circle cx="196" cy="118" r="54" fill="#ffd29a" opacity=".9"/>
<path d="M0 230 Q75 190 150 222 T300 210 V300 H0Z" fill="#1d1546" opacity=".75"/><path d="M60 120 l30 -14 l-6 18z M110 92 l24 -10 l-4 14z" fill="#fff" opacity=".85"/></svg>`);

export const demoMedia: Media = {
  has: true,
  title: "Paper Sky",
  artist: "Lumen Coast",
  album: "Summer Flows",
  playing: true,
  positionMs: 58_000,
  durationMs: 254_000,
  shuffle: false,
  repeat: 0,
  updatedAt: Date.now(),
  art,
};

export const demoLyrics = `[00:48.00]we fold the summer light
[00:53.20]into paper birds tonight
[00:58.40]and send them through the sky
[01:03.60]to find you by the sea
[01:08.80]every wing a little song
[01:14.00]that carries us along
[01:19.20]
[01:24.00]and if the wind should turn
[01:29.20]we'll know the way to burn`;

let playing = true;

export async function mockCall(cmd: string, args?: Record<string, unknown>): Promise<unknown> {
  switch (cmd) {
    case "media_state":
      if (new URLSearchParams(location.search).get("live") === "0") return null;
      return { ...demoMedia, playing, updatedAt: Date.now() };
    case "media_command":
      if (args?.action === "toggle") playing = !playing;
      return;
    case "clip_files":
      return [];
    case "volume_get":
      return [0.62, false];
    case "battery":
      return { hasBattery: true, percent: 82, charging: false, plugged: false, secsLeft: 11_520 } satisfies Battery;
    case "ocr_snip":
      await new Promise((r) => setTimeout(r, 1800));
      return "Meet at Braga Street at 9 AM.\nBring cash for the coffee stalls.";
    default:
      return;
  }
}
