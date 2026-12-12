import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Bath, Check, Gift, Moon, Smile, Sparkles, Sun, Utensils, Zap } from "lucide-react";
import { todayKey, useUi } from "../lib/store";
import { ACCS, COLOR_ITEMS, EYES, FOODS, HATS, key, level, levelXp, MOOD_TEXT, moodOf, ROOMS, SPECIAL, usePet, type GameId, type Item, type Kind, type Look } from "../lib/pet";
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

export function Coin({ n }: { n?: number }) {
  return (
    <span className="coin-n">
      <i className="coin" />
      {n}
    </span>
  );
}

export function PetView() {
  const playing = useUi((s) => s.media.playing && s.media.has);
  const pet = usePet((s) => s.pet);
  const react = usePet((s) => s.react);
  const look = usePet((s) => s.look);
  const coins = usePet((s) => s.coins);
  const [tab, setTab] = useState<Tab>("status");
  const [game, setGame] = useState<GameId | null>(null);
  const [trying, setTrying] = useState<Partial<Look> | null>(null);
  usePetTick();
  const mood = moodOf(pet, react, playing);
  const fx = react && react.until > Date.now() ? react.fx : undefined;
  const lv = level(pet.xp);
  const prog = (pet.xp - levelXp(lv)) / (levelXp(lv + 1) - levelXp(lv));
  const shown = { ...look, ...trying };

  if (game) return <PetGame game={game} onExit={() => setGame(null)} />;

  return (
    <div className="pet">
      <div className={"pet-stage room-" + shown.room} onClick={usePet.getState().pat}>
        {ROOM_DECOR[shown.room] && <span className="room-decor">{ROOM_DECOR[shown.room]}</span>}
        <motion.div
          key={react?.until ?? 0}
          className={"pet-body mood-" + mood}
          initial={false}
          animate={mood === "playing" ? { y: [0, -26, 0, -12, 0] } : mood === "love" ? { scale: [1, 1.08, 1] } : mood === "bath" ? { rotate: [0, -6, 6, -4, 0] } : { y: 0 }}
          transition={{ duration: 0.9 }}
        >
          <PetFace mood={trying ? "happy" : mood} size={118} look={shown} />
        </motion.div>
        <div className="pet-floor" />
        {trying && <span className="try-tag">Probando</span>}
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
              <input
                className="pet-name-edit"
                value={look.name}
                maxLength={14}
                spellCheck={false}
                placeholder="Isla"
                onChange={(e) => usePet.getState().setLook({ name: e.target.value })}
              />
              <span className="lv">Nivel {lv}</span>
            </div>
            <div className="xp">
              <div style={{ width: `${Math.round(prog * 100)}%` }} />
            </div>
          </div>
          <Bonus />
          <Coin n={coins} />
        </div>
        <div className="pet-seg">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              className={tab === id ? "on" : ""}
              onClick={() => {
                setTab(id);
                setTrying(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="pet-tab">
          {tab === "status" && <Status mood={mood} />}
          {tab === "food" && <Food />}
          {tab === "closet" && <Closet trying={trying} setTrying={setTrying} />}
          {tab === "games" && <Games onPlay={setGame} />}
        </div>
      </div>
    </div>
  );
}

function Bonus() {
  const day = usePet((s) => s.bonusDay);
  const [got, setGot] = useState(0);
  return (
    <AnimatePresence>
      {got ? (
        <motion.span key="got" className="bonus-got" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          +{got}
        </motion.span>
      ) : day !== todayKey() ? (
        <motion.button
          key="gift"
          className="bonus"
          title="Regalo diario"
          exit={{ opacity: 0, scale: 0.6 }}
          onClick={() => {
            setGot(usePet.getState().claimBonus());
            setTimeout(() => setGot(0), 2200);
          }}
        >
          <Gift size={14} strokeWidth={2.2} />
          <i />
        </motion.button>
      ) : null}
    </AnimatePresence>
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
          <span className="price">
            <Coin n={f.price} />
          </span>
        </button>
      ))}
    </div>
  );
}

function Closet({ trying, setTrying }: { trying: Partial<Look> | null; setTrying: (l: Partial<Look> | null) => void }) {
  const look = usePet((s) => s.look);
  const owned = usePet((s) => s.owned);
  const coins = usePet((s) => s.coins);
  const { setLook, buy } = usePet.getState();
  const [kind, setKind] = useState<Kind>("color");
  const items = KINDS.find((k) => k[0] === kind)![2];
  const has = (it: Item) => it.price === 0 || owned.includes(key(it));
  const current = items.find((it) => it.id === (trying?.[kind] ?? look[kind]))!;
  const pick = (it: Item) => {
    if (has(it)) {
      setTrying(null);
      setLook({ [kind]: it.id });
    } else setTrying({ [kind]: it.id });
  };
  return (
    <div className="closet">
      <div className="chips closet-kinds">
        {KINDS.map(([id, label]) => (
          <button
            key={id}
            className={kind === id ? "on" : ""}
            onClick={() => {
              setKind(id);
              setTrying(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={"rail k-" + kind} onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
        {items.map((it) => {
          const on = current?.id === it.id;
          return (
            <button key={it.id} className={"item" + (on ? " on" : "") + (has(it) ? "" : " locked")} title={it.label} onClick={() => pick(it)}>
              {kind === "color" ? (
                <span className="swatch" style={{ background: SPECIAL[it.id] ? `linear-gradient(135deg, ${SPECIAL[it.id].stops.join(",")})` : it.id }} />
              ) : kind === "room" ? (
                <span className={"room-thumb room-" + it.id}>{ROOM_DECOR[it.id]}</span>
              ) : (
                <PetFace mood="happy" size={38} look={{ ...look, [kind]: it.id }} />
              )}
            </button>
          );
        })}
      </div>
      {current && (
        <div className="closet-detail">
          <span className="cd-name">{current.label}</span>
          {has(current) ? (
            <span className="cd-owned">
              <Check size={12} strokeWidth={3} /> Puesto
            </span>
          ) : (
            <>
              <button className="cd-cancel" onClick={() => setTrying(null)}>
                Quitar
              </button>
              <button
                className="cd-buy"
                disabled={coins < current.price}
                onClick={() => {
                  if (buy(current)) {
                    setLook({ [kind]: current.id });
                    setTrying(null);
                  }
                }}
              >
                {coins < current.price ? `Te faltan ${current.price - coins}` : "Comprar"}
                <Coin n={current.price} />
              </button>
            </>
          )}
        </div>
      )}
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
