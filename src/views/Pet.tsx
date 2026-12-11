import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Bath, Gift, Lock, Moon, Smile, Sparkles, Sun, Utensils, Zap } from "lucide-react";
import { todayKey, useUi } from "../lib/store";
import { ACCS, COLOR_ITEMS, EYES, FOODS, HATS, key, level, levelXp, MOOD_TEXT, moodOf, ROOMS, SPECIAL, usePet, type GameId, type Item, type Kind } from "../lib/pet";
import { PetFace } from "../components/PetFace";
import { usePetTick } from "../components/Mascot";
import { PetGame } from "../components/PetGames";

type Tab = "status" | "food" | "closet" | "games";
const TABS: [Tab, string][] = [
  ["status", "Estado"],
  ["food", "Comida"],
  ["closet", "Armario"],
  ["games", "Juegos"],
];
const KINDS: [Kind, string, Item[]][] = [
  ["color", "Color", COLOR_ITEMS],
  ["hat", "Sombrero", HATS],
  ["acc", "Accesorio", ACCS],
  ["eyes", "Ojos", EYES],
  ["room", "Fondo", ROOMS],
];
const ROOM_DECOR: Record<string, string> = { bedroom: "🛏️", beach: "🌴", forest: "🌲", night: "🌙", space: "🪐", arcade: "🕹️" };

export function PetView() {
  const playing = useUi((s) => s.media.playing && s.media.has);
  const pet = usePet((s) => s.pet);
  const react = usePet((s) => s.react);
  const look = usePet((s) => s.look);
  const coins = usePet((s) => s.coins);
  const [tab, setTab] = useState<Tab>("status");
  const [game, setGame] = useState<GameId | null>(null);
  usePetTick();
  const mood = moodOf(pet, react, playing);
  const fx = react && react.until > Date.now() ? react.fx : undefined;
  const lv = level(pet.xp);
  const prog = (pet.xp - levelXp(lv)) / (levelXp(lv + 1) - levelXp(lv));

  if (game) return <PetGame game={game} onExit={() => setGame(null)} />;

  return (
    <div className="pet">
      <div className={"pet-stage room-" + look.room} onClick={usePet.getState().pat}>
        {ROOM_DECOR[look.room] && <span className="room-decor">{ROOM_DECOR[look.room]}</span>}
        <motion.div
          key={react?.until ?? 0}
          className={"pet-body mood-" + mood}
          initial={false}
          animate={mood === "playing" ? { y: [0, -26, 0, -12, 0] } : mood === "love" ? { scale: [1, 1.08, 1] } : mood === "bath" ? { rotate: [0, -6, 6, -4, 0] } : { y: 0 }}
          transition={{ duration: 0.9 }}
        >
          <PetFace mood={mood} size={118} />
        </motion.div>
        <div className="pet-floor" />
        {mood === "bath" && (
          <div className="bubbles">
            {Array.from({ length: 7 }, (_, i) => (
              <i key={i} style={{ left: `${18 + i * 10}%`, animationDelay: `${i * 0.18}s` }} />
            ))}
          </div>
        )}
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
      <div className="pet-side">
        <div className="pet-head">
          <div className="pet-title">
            <div className="pet-name">
              {look.name || "Isla"} <span className="lv">Nv {lv}</span>
            </div>
            <div className="xp">
              <div style={{ width: `${Math.round(prog * 100)}%` }} />
            </div>
          </div>
          <Bonus />
          <span className="coins">🪙 {coins}</span>
        </div>
        <div className="pet-seg">
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="pet-tab">
          {tab === "status" && <Status mood={mood} />}
          {tab === "food" && <Food />}
          {tab === "closet" && <Closet />}
          {tab === "games" && <Games onPlay={setGame} />}
        </div>
      </div>
    </div>
  );
}

function Bonus() {
  const day = usePet((s) => s.bonusDay);
  const [got, setGot] = useState(0);
  if (got) return <span className="bonus got">+{got} 🪙</span>;
  if (day === todayKey()) return null;
  return (
    <button className="bonus" onClick={() => setGot(usePet.getState().claimBonus())} title="Regalo diario">
      <Gift size={13} /> Regalo
    </button>
  );
}

function Status({ mood }: { mood: ReturnType<typeof moodOf> }) {
  const pet = usePet((s) => s.pet);
  const { bath, sleep } = usePet.getState();
  return (
    <>
      <div className="sub mood-text">{MOOD_TEXT[mood]}</div>
      <div className="pet-stats">
        <Stat icon={<Utensils size={12} />} label="Comida" v={pet.hunger} color="#ff9f0a" />
        <Stat icon={<Smile size={12} />} label="Diversión" v={pet.fun} color="#ff375f" />
        <Stat icon={<Zap size={12} />} label="Energía" v={pet.energy} color="#30d158" />
        <Stat icon={<Sparkles size={12} />} label="Limpieza" v={pet.clean} color="#64d2ff" />
      </div>
      <div className="pet-actions">
        <button onClick={bath} disabled={pet.sleeping}>
          <Bath size={13} /> Bañar
        </button>
        <button onClick={sleep}>
          {pet.sleeping ? <Sun size={13} /> : <Moon size={13} />} {pet.sleeping ? "Despertar" : "Dormir"}
        </button>
      </div>
    </>
  );
}

function Food() {
  const coins = usePet((s) => s.coins);
  const sleeping = usePet((s) => s.pet.sleeping);
  return (
    <div className="food-grid">
      {FOODS.map((f) => (
        <button key={f.id} disabled={coins < f.price || sleeping} onClick={() => usePet.getState().eat(f)} title={f.label}>
          <span className="em">{f.emoji}</span>
          <span className="price">🪙 {f.price}</span>
        </button>
      ))}
    </div>
  );
}

function Closet() {
  const look = usePet((s) => s.look);
  const owned = usePet((s) => s.owned);
  const coins = usePet((s) => s.coins);
  const { setLook, buy } = usePet.getState();
  const [kind, setKind] = useState<Kind>("color");
  const items = KINDS.find((k) => k[0] === kind)![2];
  return (
    <div className="closet">
      <div className="closet-top">
        <input className="field slim pet-name-in" value={look.name} maxLength={14} onChange={(e) => setLook({ name: e.target.value })} placeholder="Nombre" />
        <div className="chips">
          {KINDS.map(([id, label]) => (
            <button key={id} className={kind === id ? "on" : ""} onClick={() => setKind(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className={"closet-grid k-" + kind}>
        {items.map((it) => {
          const has = it.price === 0 || owned.includes(key(it));
          const on = look[kind] === it.id;
          const poor = !has && coins < it.price;
          return (
            <button
              key={it.id}
              className={"item" + (on ? " on" : "") + (poor ? " poor" : "")}
              title={it.label}
              onClick={() => (has || buy(it)) && setLook({ [kind]: it.id })}
            >
              {kind === "color" ? (
                <span className="swatch" style={{ background: SPECIAL[it.id] ? `linear-gradient(135deg, ${SPECIAL[it.id].stops.join(",")})` : it.id }} />
              ) : kind === "room" ? (
                <span className={"room-thumb room-" + it.id}>{ROOM_DECOR[it.id]}</span>
              ) : (
                <PetFace mood="happy" size={40} look={{ [kind]: it.id }} />
              )}
              {!has && (
                <span className="tag">
                  {poor && <Lock size={8} />} {it.price}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Games({ onPlay }: { onPlay: (g: GameId) => void }) {
  const best = usePet((s) => s.best);
  const energy = usePet((s) => s.pet.energy);
  const sleeping = usePet((s) => s.pet.sleeping);
  const tired = energy < 10 || sleeping;
  const list: [GameId, string, string, string][] = [
    ["catch", "🍕", "Atrapa la comida", "Evita las bombas"],
    ["jump", "🌵", "Salta", "Esquiva y coge monedas"],
  ];
  return (
    <div className="game-list-pet">
      {list.map(([id, em, title, sub]) => (
        <button key={id} className="game-card" disabled={tired} onClick={() => onPlay(id)}>
          <span className="em">{em}</span>
          <span className="gc-text">
            <b>{title}</b>
            <span className="sub">{tired ? (sleeping ? "Está durmiendo" : "Sin energía") : `${sub} · récord ${best[id]}`}</span>
          </span>
        </button>
      ))}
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
