import { motion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { useData, waterToday } from "../lib/store";
import { useSettings } from "../lib/settings";

export const liters = (ml: number) => (ml / 1000).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

export function Water() {
  const ml = useData((s) => waterToday(s.water));
  const drink = useData((s) => s.drink);
  const goal = useSettings((s) => s.waterGoal);
  const glass = useSettings((s) => s.glassMl);
  const pct = Math.min(1, ml / goal);
  const glasses = Math.round(goal / glass);
  const filled = Math.floor(ml / glass);

  return (
    <div className="water">
      <div className="bottle">
        <motion.div className="bottle-fill" initial={false} animate={{ height: `${pct * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 18 }}>
          <span className="wave" />
        </motion.div>
        <span className="bottle-pct">{Math.round(pct * 100)}%</span>
      </div>
      <div className="water-info">
        <div className="sub">Agua de hoy</div>
        <div className="big">
          {liters(ml)}
          <small> / {liters(goal)} L</small>
        </div>
        <div className="glasses">
          {Array.from({ length: Math.min(glasses, 16) }, (_, i) => (
            <i key={i} className={i < filled ? "on" : ""} />
          ))}
        </div>
        <div className="water-btns">
          <button className="pill-btn main" onClick={() => drink(glass)}>
            <Plus size={14} strokeWidth={2.6} /> {glass} ml
          </button>
          <button className="pill-btn" onClick={() => drink(500)}>
            <Plus size={14} strokeWidth={2.6} /> 500 ml
          </button>
          <button className="pill-btn icon" onClick={() => drink(-glass)} title="Deshacer">
            <Minus size={14} strokeWidth={2.6} />
          </button>
        </div>
      </div>
    </div>
  );
}
