import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useData, todayKey, type CalEvent, type Task } from "../lib/store";
import { useSettings } from "../lib/settings";

const LETTERS = ["D", "L", "M", "X", "J", "V", "S"];
const hm = (ms: number) => new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const keyOf = (d: Date) => todayKey(d);
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};

function tasksFor(tasks: Task[], k: string) {
  const today = todayKey();
  return tasks.filter((t) => (k === today ? (!t.due || t.due <= today) && (!t.done || t.day === today) : t.due === k));
}

function label(k: string) {
  const diff = Math.round((fromKey(k).getTime() - fromKey(todayKey()).getTime()) / 86_400_000);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff === -1) return "Ayer";
  return fromKey(k).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" }).replace(".", "");
}

export function Today() {
  const [sel, setSel] = useState(todayKey());
  return (
    <div className="today">
      <Calendar sel={sel} onSelect={setSel} />
      <Tasks sel={sel} onToday={() => setSel(todayKey())} />
    </div>
  );
}

function Calendar({ sel, onSelect }: { sel: string; onSelect: (k: string) => void }) {
  const [offset, setOffset] = useState(0);
  const weekStart = useSettings((s) => s.weekStart);
  const view = useSettings((s) => s.calView);
  const events = useData((s) => s.events);
  const tasks = useData((s) => s.tasks);
  const evDays = new Set(events.map((e) => keyOf(new Date(e.start))));
  const taskDays = new Set(tasks.filter((t) => t.due && !t.done).map((t) => t.due!));
  const now = new Date();
  const today = todayKey();
  const dows = Array.from({ length: 7 }, (_, i) => LETTERS[(i + weekStart) % 7]);

  let base: Date;
  let cells: Date[];
  let title: string;
  if (view === "week") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() - weekStart + 7) % 7) + offset * 7);
    base = start;
    cells = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    title = start.toLocaleDateString("es-ES", { month: "long" });
  } else {
    base = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const lead = (base.getDay() - weekStart + 7) % 7;
    const days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => new Date(base.getFullYear(), base.getMonth(), i - lead + 1));
    title = base.toLocaleDateString("es-ES", { month: "long" });
  }
  const selDate = fromKey(sel);
  const dayEvents = view === "week" ? events.filter((e) => keyOf(new Date(e.start)) === sel).slice(0, 3) : [];

  const pick = (c: Date) => {
    if (view === "month" && c.getMonth() !== base.getMonth()) setOffset(offset + (c < base ? -1 : 1));
    onSelect(keyOf(c));
  };
  const home = () => {
    setOffset(0);
    onSelect(today);
  };

  return (
    <div className={"card cal " + view}>
      <div className="cal-head">
        <button className="cal-title" onClick={home} title="Volver a hoy">
          <b>{title}</b> <span className="yr">{base.getFullYear()}</span>
        </button>
        <div>
          <button className="icon-btn sm" onClick={() => setOffset(offset - 1)}>
            <ChevronLeft size={14} />
          </button>
          <button className="icon-btn sm" onClick={() => setOffset(offset + 1)}>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
      <div className="cal-grid">
        {dows.map((d, i) => (
          <span key={i} className="dow">
            {d}
          </span>
        ))}
        {cells.map((c, i) => {
          const k = keyOf(c);
          return (
            <button
              key={i}
              onClick={() => pick(c)}
              className={
                "d" +
                (view === "month" && c.getMonth() !== base.getMonth() ? " out" : "") +
                (c.getDay() === 0 || c.getDay() === 6 ? " wk" : "") +
                (k === today ? " today" : "") +
                (k === sel ? " sel" : "") +
                (evDays.has(k) ? " ev" : "") +
                (taskDays.has(k) ? " tk" : "")
              }
            >
              {c.getDate()}
            </button>
          );
        })}
      </div>
      {view === "week" && (
        <div className="week-events">
          {dayEvents.length ? (
            dayEvents.map((e) => (
              <div key={e.id} className="wev">
                <i />
                <span className="t">{e.title}</span>
                <span className="w">{e.allDay ? "Todo el día" : hm(e.start)}</span>
              </div>
            ))
          ) : (
            <div className="sub">Sin eventos el {selDate.toLocaleDateString("es-ES", { weekday: "long" })}</div>
          )}
        </div>
      )}
    </div>
  );
}

function Tasks({ sel, onToday }: { sel: string; onToday: () => void }) {
  const tasks = useData((s) => s.tasks);
  const events = useData((s) => s.events);
  const { addTask, toggleTask, removeTask } = useData.getState();
  const [text, setText] = useState("");
  const today = todayKey();
  const list = tasksFor(tasks, sel).sort((a, b) => Number(a.done) - Number(b.done) || (a.time ?? "99").localeCompare(b.time ?? "99"));
  const dayEvents: CalEvent[] = events.filter((e) => keyOf(new Date(e.start)) === sel);
  const done = list.filter((t) => t.done).length;
  const past = sel < today;

  return (
    <div className="tasks">
      <div className="tasks-head">
        <span className="h">{label(sel)}</span>
        {sel !== today ? (
          <button className="pill-btn" onClick={onToday}>
            Hoy
          </button>
        ) : (
          list.length > 0 && (
            <span className="sub">
              {done} de {list.length}
            </span>
          )
        )}
      </div>
      <div className="task-list">
        {dayEvents.map((e) => (
          <div key={e.id} className={"task event" + (e.end && e.end < Date.now() ? " done" : "")}>
            <span className="ev-mark" />
            <span className="txt">{e.title}</span>
            <span className="chip">{e.allDay ? "Todo el día" : `${hm(e.start)}–${hm(e.end)}`}</span>
          </div>
        ))}
        <AnimatePresence initial={false}>
          {list.map((t) => (
            <motion.div
              layout
              key={t.id}
              className={"task" + (t.done ? " done" : "")}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 12, transition: { duration: 0.15 } }}
              transition={{ type: "spring", stiffness: 500, damping: 40 }}
            >
              <button className="check" onClick={() => toggleTask(t.id)}>
                {t.done && <Check size={11} strokeWidth={3.4} />}
              </button>
              <span className="txt">{t.text}</span>
              {t.due && t.due < today && <span className="chip late">{label(t.due)}</span>}
              {t.time && <span className="chip">{t.end ? `${t.time}–${t.end}` : t.time}</span>}
              <button className="x" onClick={() => removeTask(t.id)}>
                <X size={13} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {!list.length && !dayEvents.length && (
          <div className="hint">
            {sel === today
              ? "Nada pendiente. Escribe una tarea abajo; añade una hora («13:30» o «9:00-10:00») y te aviso en el notch."
              : past
                ? "Nada este día."
                : "Nada planeado. Escribe abajo para añadir una tarea a este día."}
          </div>
        )}
      </div>
      {!past && (
        <input
          className="field"
          placeholder={sel === today ? "Nueva tarea…" : `Nueva tarea para ${label(sel).toLowerCase()}…`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim()) {
              addTask(text, sel === today ? undefined : sel);
              setText("");
            }
          }}
        />
      )}
    </div>
  );
}
