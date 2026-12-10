import { fetchText } from "./bridge";
import type { CalEvent } from "./store";

type Raw = Record<string, { value: string; params: Record<string, string> }[]>;

function unfold(text: string) {
  return text.replace(/\r?\n[ \t]/g, "");
}

function parseBlocks(text: string): Raw[] {
  const out: Raw[] = [];
  let cur: Raw | null = null;
  for (const line of unfold(text).split(/\r?\n/)) {
    if (line === "BEGIN:VEVENT") cur = {};
    else if (line === "END:VEVENT") {
      if (cur) out.push(cur);
      cur = null;
    } else if (cur) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      const [name, ...ps] = line.slice(0, i).split(";");
      const params = Object.fromEntries(ps.map((p) => p.split("=") as [string, string]));
      (cur[name] ??= []).push({ value: line.slice(i + 1), params });
    }
  }
  return out;
}

function tzOffset(ms: number, tz: string) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms;
}

function toMs(v: string, tz?: string): { ms: number; allDay: boolean } {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return { ms: NaN, allDay: false };
  const [, y, mo, d, h, mi, s, z] = m;
  if (!h) return { ms: new Date(+y, +mo - 1, +d).getTime(), allDay: true };
  const utc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  if (z) return { ms: utc, allDay: false };
  if (tz) {
    try {
      const guess = utc - tzOffset(utc, tz);
      return { ms: utc - tzOffset(guess, tz), allDay: false };
    } catch {}
  }
  return { ms: new Date(+y, +mo - 1, +d, +h, +mi, +s).getTime(), allDay: false };
}

const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function expand(start: number, rule: string, from: number, to: number, exdates: Set<number>): number[] {
  const r = Object.fromEntries(rule.split(";").map((p) => p.split("=")));
  const interval = +(r.INTERVAL ?? 1);
  const until = r.UNTIL ? toMs(r.UNTIL).ms : Infinity;
  const count = r.COUNT ? +r.COUNT : Infinity;
  const byday: number[] | null = r.BYDAY ? r.BYDAY.split(",").map((d: string) => DAYS.indexOf(d.slice(-2))) : null;
  const out: number[] = [];
  const base = new Date(start);
  let n = 0;
  let i0 = 0;
  if (count === Infinity && start < from - 8 * 86_400_000) {
    const days = Math.floor((from - start) / 86_400_000) - 8;
    if (r.FREQ === "DAILY") i0 = Math.floor(days / interval);
    else if (r.FREQ === "WEEKLY") i0 = days - (days % (7 * interval));
    else if (r.FREQ === "MONTHLY") i0 = Math.floor(days / 31 / interval);
    else if (r.FREQ === "YEARLY") i0 = Math.floor(days / 366 / interval);
  }
  for (let i = i0; i < i0 + 2000 && n < count; i++) {
    const d = new Date(base);
    if (r.FREQ === "DAILY") d.setDate(base.getDate() + i * interval);
    else if (r.FREQ === "WEEKLY") d.setDate(base.getDate() + i);
    else if (r.FREQ === "MONTHLY") d.setMonth(base.getMonth() + i * interval);
    else if (r.FREQ === "YEARLY") d.setFullYear(base.getFullYear() + i * interval);
    else break;
    const t = d.getTime();
    if (t > until || t > to) break;
    if (r.FREQ === "WEEKLY") {
      const weeks = Math.floor((t - base.getTime()) / (7 * 86_400_000));
      if (weeks % interval) continue;
      if (byday ? !byday.includes(d.getDay()) : d.getDay() !== base.getDay()) continue;
    }
    n++;
    if (t >= from && !exdates.has(t)) out.push(t);
  }
  return out;
}

export async function loadCalendar(url: string): Promise<CalEvent[] | null> {
  const text = await fetchText(url.replace(/^webcal:/, "https:"));
  if (!text?.includes("BEGIN:VCALENDAR")) return null;
  const now = Date.now();
  const from = now - 35 * 86_400_000;
  const to = now + 70 * 86_400_000;
  const out: CalEvent[] = [];
  for (const b of parseBlocks(text)) {
    const ds = b.DTSTART?.[0];
    if (!ds) continue;
    const s = toMs(ds.value, ds.params.TZID);
    const de = b.DTEND?.[0];
    const e = de ? toMs(de.value, de.params.TZID).ms : s.ms + (s.allDay ? 86_400_000 : 3_600_000);
    const len = e - s.ms;
    const title = (b.SUMMARY?.[0]?.value ?? "Evento").replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, " ");
    const uidv = b.UID?.[0]?.value ?? title;
    const ex = new Set((b.EXDATE ?? []).flatMap((x) => x.value.split(",").map((v) => toMs(v, x.params.TZID).ms)));
    const rule = b.RRULE?.[0]?.value;
    const starts = rule ? expand(s.ms, rule, from, to, ex) : s.ms >= from && s.ms <= to ? [s.ms] : [];
    for (const st of starts) out.push({ id: `${uidv}@${st}`, title, start: st, end: st + len, allDay: s.allDay });
  }
  return out.sort((a, b) => a.start - b.start);
}
