import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useData, todayKey, type CalEvent } from "../lib/store";
import { useSettings } from "../lib/settings";

const LETTERS = ["D", "L", "M", "X", "J", "V", "S"];
const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const hm = (ms: number) => new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

function eventDays(events: CalEvent[]) {
  return new Set(events.map((e) => new Date(e.start).toDateString()));
}

export function Today() {
  return (
    <div className="today">
      <Calendar />
      <Tasks />
    </div>
  );
}

function Calendar() {
  const [offset, setOffset] = useState(0);
  const weekStart = useSettings((s) => s.weekStart);
  const view = useSettings((s) => s.calView);
  const events = useData((s) => s.events);
  const marks = eventDays(events);
  const now = new Date();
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
  const weekEvents = view === "week" ? events.filter((e) => e.start >= cells[0].getTime() && e.start < cells[6].getTime() + 86_400_000).slice(0, 4) : [];

  return (
    <div className={"card cal " + view}>
      <div className="cal-head">
        <span>
          <b>{title}</b> <span className="yr">{base.getFullYear()}</span>
        </span>
        <div>
          <button className="icon-btn sm" onClick={() => setOffset(offset - 1)}>
            <ChevronLeft size={14} />
          </button>
          <button className="icon-btn sm" onClick={() => setOffset(offset + 1)} onDoubleClick={() => setOffset(0)}>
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
        {cells.map((c, i) => (
          <span
            key={i}
            className={
              "d" +
              (view === "month" && c.getMonth() !== base.getMonth() ? " out" : "") +
              (c.getDay() === 0 || c.getDay() === 6 ? " wk" : "") +
              (same(c, now) ? " today" : "") +
              (marks.has(c.toDateString()) ? " ev" : "")
            }
          >
            {c.getDate()}
          </span>
        ))}
      </div>
      {view === "week" && (
        <div className="week-events">
          {weekEvents.length ? (
            weekEvents.map((e) => (
              <div key={e.id} className="wev">
                <i />
                <span className="t">{e.title}</span>
                <span className="w">{new Date(e.start).toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</span>
              </div>
            ))
          ) : (
            <div className="sub">Sin eventos esta semana</div>
          )}
        </div>
      )}
    </div>
  );
}

function Tasks() {
  const tasks = useData((s) => s.tasks);
  const events = useData((s) => s.events);
  const { addTask, toggleTask, removeTask } = useData.getState();
  const [text, setText] = useState("");
  const today = todayKey();
  const list = tasks
    .filter((t) => !t.done || t.day === today)
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.time ?? "99").localeCompare(b.time ?? "99"));
  const todayEvents = events.filter((e) => same(new Date(e.start), new Date()));
  const done = list.filter((t) => t.done).length;

  return (
    <div className="tasks">
      <div className="tasks-head">
        <span className="h">Hoy</span>
        {list.length > 0 && (
          <span className="sub">
            {done} de {list.length}
          </span>
        )}
      </div>
      <div className="task-list">
        {todayEvents.map((e) => (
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
              {t.time && <span className="chip">{t.end ? `${t.time}–${t.end}` : t.time}</span>}
              <button className="x" onClick={() => removeTask(t.id)}>
                <X size={13} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {!list.length && !todayEvents.length && <div className="hint">Nada pendiente. Escribe una tarea abajo; añade una hora («13:30» o «9:00-10:00») y te aviso en el notch.</div>}
      </div>
      <input
        className="field"
        placeholder="Nueva tarea…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && text.trim()) {
            addTask(text);
            setText("");
          }
        }}
      />
    </div>
  );
}
