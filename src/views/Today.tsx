import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useData, todayKey } from "../lib/store";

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
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const lead = (base.getDay() + 6) % 7;
  const days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => new Date(base.getFullYear(), base.getMonth(), i - lead + 1));
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();

  return (
    <div className="card cal">
      <div className="cal-head">
        <span>
          <b>{base.toLocaleDateString("es-ES", { month: "long" })}</b> <span className="yr">{base.getFullYear()}</span>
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
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
          <span key={d} className="dow">
            {d}
          </span>
        ))}
        {cells.map((c, i) => (
          <span key={i} className={"d" + (c.getMonth() !== base.getMonth() ? " out" : "") + (i % 7 > 4 ? " wk" : "") + (same(c, now) ? " today" : "")}>
            {c.getDate()}
          </span>
        ))}
      </div>
    </div>
  );
}

function Tasks() {
  const tasks = useData((s) => s.tasks);
  const { addTask, toggleTask, removeTask } = useData.getState();
  const [text, setText] = useState("");
  const today = todayKey();
  const list = tasks
    .filter((t) => !t.done || t.day === today)
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.time ?? "99").localeCompare(b.time ?? "99"));
  const done = list.filter((t) => t.done).length;

  return (
    <div className="tasks">
      <div className="tasks-head">
        <span className="h">Tareas</span>
        {list.length > 0 && <span className="sub">{done} de {list.length}</span>}
      </div>
      <div className="task-list">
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
              {t.time && <span className="chip">{t.time}</span>}
              <button className="x" onClick={() => removeTask(t.id)}>
                <X size={13} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {!list.length && <div className="hint">Nada pendiente. Escribe una tarea abajo; si añades una hora como 13:30, te aviso en el notch.</div>}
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
