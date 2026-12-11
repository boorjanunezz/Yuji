import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check, Moon, Palette, Smile, Sun, Utensils, Zap } from "lucide-react";
import { useUi } from "../lib/store";
import { ACCS, COLORS, HATS, MOOD_TEXT, moodOf, usePet } from "../lib/pet";
import { PetFace } from "../components/PetFace";
import { usePetTick } from "../components/Mascot";

const FX: Partial<Record<string, string>> = { eating: "🍎", love: "💕", playing: "⚽" };

export function PetView() {
  const playing = useUi((s) => s.media.playing && s.media.has);
  const pet = usePet((s) => s.pet);
  const react = usePet((s) => s.react);
  const look = usePet((s) => s.look);
  const { feed, play, pat, sleep, setLook } = usePet.getState();
  const [edit, setEdit] = useState(false);
  usePetTick();
  const mood = moodOf(pet, react, playing);
  const fx = react && react.until > Date.now() ? FX[react.mood] : undefined;

  return (
    <div className="pet">
      <div className="pet-stage" onClick={pat}>
        <motion.div
          key={react?.until ?? 0}
          className={"pet-body mood-" + mood}
          initial={false}
          animate={mood === "playing" ? { y: [0, -26, 0, -12, 0] } : mood === "love" ? { scale: [1, 1.08, 1] } : { y: 0 }}
          transition={{ duration: 0.9 }}
        >
          <PetFace mood={mood} size={124} />
        </motion.div>
        <div className="pet-floor" />
        <AnimatePresence>
          {fx && (
            <motion.span
              key={react!.until}
              className="pet-fx"
              initial={{ opacity: 0, y: 10, scale: 0.6 }}
              animate={{ opacity: 1, y: -34, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8 }}
            >
              {fx}
            </motion.span>
          )}
        </AnimatePresence>
        {mood === "sleep" && <span className="pet-zz">z z</span>}
      </div>
      {edit ? (
        <div className="pet-side pet-edit">
          <div className="pet-edit-head">
            <input className="field slim pet-name-in" value={look.name} maxLength={14} onChange={(e) => setLook({ name: e.target.value })} placeholder="Nombre" />
            <button className="round sm" onClick={() => setEdit(false)} title="Listo">
              <Check size={13} strokeWidth={2.6} />
            </button>
          </div>
          <div className="swatches">
            {COLORS.map((c) => (
              <button key={c} className={"sw" + (look.color === c ? " on" : "")} style={{ background: c }} onClick={() => setLook({ color: c })} />
            ))}
          </div>
          <div className="chips">
            {HATS.map(([id, label]) => (
              <button key={id} className={look.hat === id ? "on" : ""} onClick={() => setLook({ hat: id })}>
                {label}
              </button>
            ))}
          </div>
          <div className="chips">
            {ACCS.map(([id, label]) => (
              <button key={id} className={look.acc === id ? "on" : ""} onClick={() => setLook({ acc: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : (
      <div className="pet-side">
        <div className="pet-head">
          <div>
            <div className="pet-name">{look.name || "Isla"}</div>
            <div className="sub">{MOOD_TEXT[mood]}</div>
          </div>
          <button className="round sm ghost" onClick={() => setEdit(true)} title="Personalizar">
            <Palette size={14} />
          </button>
        </div>
        <div className="pet-stats">
          <Stat icon={<Utensils size={13} />} label="Comida" v={pet.hunger} color="#ff9f0a" />
          <Stat icon={<Smile size={13} />} label="Diversión" v={pet.fun} color="#ff375f" />
          <Stat icon={<Zap size={13} />} label="Energía" v={pet.energy} color="#30d158" />
        </div>
        <div className="pet-actions">
          <button onClick={feed}>🍎 Comer</button>
          <button onClick={play} disabled={pet.energy < 8}>
            ⚽ Jugar
          </button>
          <button onClick={sleep}>
            {pet.sleeping ? <Sun size={13} /> : <Moon size={13} />} {pet.sleeping ? "Despertar" : "Dormir"}
          </button>
        </div>
      </div>
      )}
    </div>
  );
}

function Stat({ icon, label, v, color }: { icon: React.ReactNode; label: string; v: number; color: string }) {
  return (
    <div className="pet-stat">
      <span className="ic" style={{ color }}>
        {icon}
      </span>
      <span className="lb">{label}</span>
      <div className="bar">
        <div style={{ width: `${v}%`, background: v < 22 ? "#ff453a" : color }} />
      </div>
    </div>
  );
}
