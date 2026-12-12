import { useEffect, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { useUi } from "../lib/store";
import { FOODS, usePet, type GameId } from "../lib/pet";
import { PetFace } from "./PetFace";
import { Coin } from "../views/Pet";

type Drop = { x: number; y: number; v: number; e: string; kind: "food" | "coin" | "bomb" };
type Obs = { x: number; w: number; h: number; e: string; coin?: boolean; y?: number; done?: boolean };

const PET = 46;

export function PetGame({ game, onExit }: { game: GameId; onExit: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const petEl = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const [hud, setHud] = useState({ score: 0, lives: 3 });
  const [over, setOver] = useState<{ score: number; coins: number; record: boolean } | null>(null);
  const [mood, setMood] = useState<"playing" | "angry" | "eating">("playing");

  useEffect(() => {
    useUi.getState().set({ gameActive: true });
    return () => useUi.getState().set({ gameActive: false });
  }, []);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    const W = c.clientWidth;
    const H = c.clientHeight;
    c.width = W * dpr;
    c.height = H * dpr;
    ctx.scale(dpr, dpr);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    setOver(null);
    setMood("playing");
    let score = 0;
    let lives = 3;
    let alive = true;
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let px = W / 2;
    let target = W / 2;
    let py = 0;
    let vy = 0;
    const keys = new Set<string>();
    const drops: Drop[] = [];
    const obs: Obs[] = [];
    let spawn = 0;
    let moodTimer = 0;
    const ground = H - 14;
    const flash = (m: "angry" | "eating") => {
      setMood(m);
      clearTimeout(moodTimer);
      moodTimer = window.setTimeout(() => setMood("playing"), 450);
    };
    const end = () => {
      alive = false;
      const best = usePet.getState().best[game];
      const coins = usePet.getState().played(game, score);
      setOver({ score, coins, record: score > best });
    };
    const jump = () => {
      if (py === 0) vy = -560;
    };

    const step = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.clearRect(0, 0, W, H);
      if (game === "catch") {
        if (keys.has("ArrowLeft")) target -= 420 * dt;
        if (keys.has("ArrowRight")) target += 420 * dt;
        target = Math.max(PET / 2, Math.min(W - PET / 2, target));
        px += (target - px) * Math.min(1, dt * 16);
        spawn -= dt;
        if (spawn <= 0) {
          spawn = Math.max(0.28, 0.9 - t * 0.012);
          const r = Math.random();
          const kind = r < 0.2 + Math.min(0.15, t * 0.003) ? "bomb" : r < 0.32 ? "coin" : "food";
          const e = kind === "bomb" ? "💣" : kind === "coin" ? "🪙" : FOODS[Math.floor(Math.random() * FOODS.length)].emoji;
          drops.push({ x: 16 + Math.random() * (W - 32), y: -16, v: 110 + Math.random() * 60 + t * 3, e, kind });
        }
        ctx.font = "22px 'Segoe UI Emoji', sans-serif";
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += d.v * dt;
          ctx.fillText(d.e, d.x, d.y);
          const hit = Math.abs(d.x - px) < PET / 2 + 6 && d.y > ground - PET && d.y < ground - 6;
          if (hit) {
            drops.splice(i, 1);
            if (d.kind === "bomb") {
              lives--;
              flash("angry");
              if (lives <= 0) end();
            } else {
              score += d.kind === "coin" ? 3 : 1;
              flash("eating");
            }
            setHud({ score, lives });
          } else if (d.y > H + 20) drops.splice(i, 1);
        }
        petEl.current!.style.transform = `translate(${px - PET / 2}px, ${ground - PET}px)`;
      } else {
        const speed = 220 + t * 9;
        px = 70;
        if (keys.has(" ") || keys.has("ArrowUp")) jump();
        vy += 1500 * dt;
        py = Math.min(0, py + vy * dt);
        if (py === 0) vy = 0;
        spawn -= dt;
        if (spawn <= 0) {
          spawn = 0.75 + Math.random() * 0.9 - Math.min(0.35, t * 0.01);
          const tall = Math.random() < 0.35;
          obs.push({ x: W + 20, w: 22, h: tall ? 34 : 22, e: tall ? "🌵" : "🪨" });
          if (Math.random() < 0.5) obs.push({ x: W + 110 + Math.random() * 60, w: 18, h: 18, e: "🪙", coin: true, y: ground - 70 - Math.random() * 30 });
        }
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(0, ground, W, 2);
        for (let i = obs.length - 1; i >= 0; i--) {
          const o = obs[i];
          o.x -= speed * dt;
          const oy = o.coin ? o.y! : ground - o.h / 2;
          ctx.font = `${o.h + 4}px 'Segoe UI Emoji', sans-serif`;
          ctx.fillText(o.e, o.x, oy);
          const top = ground - PET + py;
          const hx = Math.abs(o.x - px) < (PET - 14) / 2 + o.w / 2;
          if (o.coin) {
            if (hx && Math.abs(oy - (top + PET / 2)) < PET / 2 + 6) {
              obs.splice(i, 1);
              score += 3;
              flash("eating");
              setHud({ score, lives });
              continue;
            }
          } else if (hx && top + PET - 6 > ground - o.h) {
            flash("angry");
            end();
            break;
          } else if (!o.done && o.x < px - PET / 2) {
            o.done = true;
            score += 1;
            setHud({ score, lives });
          }
          if (o.x < -30) obs.splice(i, 1);
        }
        petEl.current!.style.transform = `translate(${px - PET / 2}px, ${ground - PET + py}px)`;
      }
      if (alive) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const move = (e: PointerEvent) => {
      target = e.clientX - c.getBoundingClientRect().left;
    };
    const down = () => game === "jump" && jump();
    const kd = (e: KeyboardEvent) => {
      keys.add(e.key);
      if (e.key === " ") e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => keys.delete(e.key);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerdown", down);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    setHud({ score: 0, lives: 3 });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(moodTimer);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, [game, run]);

  return (
    <div className="pet-game">
      <canvas ref={canvas} />
      <div ref={petEl} className="game-pet">
        <PetFace mood={over ? "angry" : mood} size={PET} />
      </div>
      <div className="game-hud">
        <span>{hud.score}</span>
        {game === "catch" && <span className="lives">{"❤️".repeat(Math.max(0, hud.lives))}</span>}
        <button className="round sm ghost" onClick={onExit} title="Salir">
          <X size={13} />
        </button>
      </div>
      {!over && hud.score === 0 && <div className="game-tip">{game === "catch" ? "Mueve el ratón · evita las bombas" : "Clic o espacio para saltar"}</div>}
      {over && (
        <div className="game-over">
          <div className="go-score">{over.score}</div>
          <div className="sub">{over.record ? "¡Nuevo récord!" : `Récord ${usePet.getState().best[game]}`}</div>
          <div className="go-coins">
            +<Coin n={over.coins} />
          </div>
          <div className="go-actions">
            <button onClick={() => setRun((r) => r + 1)}>
              <RotateCcw size={13} /> Otra vez
            </button>
            <button onClick={onExit}>Salir</button>
          </div>
        </div>
      )}
    </div>
  );
}
