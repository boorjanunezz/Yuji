import { motion, Reorder, useDragControls } from "motion/react";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Bell, Check, GripVertical, Inbox, LayoutGrid, ListChecks, Minus, Music, Palette, PawPrint, RectangleHorizontal, Search, Settings, X,
} from "lucide-react";
import { call, isTauri, type Monitor as Mon } from "../lib/bridge";
import { ACCENTS, CITIES, cityName, DEFAULTS, useRootAccent, useSettings, type PageId, type Settings as St, type WidgetId } from "../lib/settings";
import { level, usePet } from "../lib/pet";
import { PAGES } from "../components/Panel";
import { PetFace } from "../components/PetFace";
import { Group, Keys, QueryCtx, Row, Seg, Slider, Toggle, useHit } from "./ui";

type Section = { id: string; label: string; sub: string; icon: typeof Bell; color: string; view: () => React.JSX.Element };

const SECTIONS: Section[] = [
  { id: "general", label: "General", sub: "Inicio, sonidos y atajos", icon: Settings, color: "#8e8e93", view: General },
  { id: "notch", label: "Notch", sub: "Forma, tamaño y dónde vive", icon: RectangleHorizontal, color: "#0a84ff", view: Notch },
  { id: "appearance", label: "Apariencia", sub: "Color, cristal y movimiento", icon: Palette, color: "#5e5ce6", view: Appearance },
  { id: "pages", label: "Páginas y widgets", sub: "Qué ves al abrir el notch", icon: LayoutGrid, color: "#32ade6", view: Pages },
  { id: "music", label: "Música", sub: "Letras y volumen", icon: Music, color: "#ff375f", view: MusicSec },
  { id: "productivity", label: "Productividad", sub: "Tareas, calendario, Pomodoro y agua", icon: ListChecks, color: "#30d158", view: Productivity },
  { id: "alerts", label: "Avisos", sub: "Notificaciones e indicadores del sistema", icon: Bell, color: "#ff453a", view: Alerts },
  { id: "shelf", label: "Bandeja", sub: "Archivos, portapapeles y OCR", icon: Inbox, color: "#ff9f0a", view: Shelf },
  { id: "pet", label: "Mascota", sub: "Tu compañero del notch", icon: PawPrint, color: "#ff6482", view: PetSec },
];
const ABOUT: Section = { id: "about", label: "Isla", sub: "Versión 0.3 · uso personal", icon: Settings, color: "#000", view: About };

const useS = useSettings;
const setS = (p: Partial<St>) => useSettings.getState().set(p);

async function win(action: "close" | "minimize") {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  void getCurrentWindow()[action]();
}

export function SettingsApp() {
  const [sec, setSec] = useState("general");
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useRootAccent();
  const current = [...SECTIONS, ABOUT].find((s) => s.id === sec)!;

  useEffect(() => {
    if (!isTauri) return;
    let emit: ((e: string) => Promise<void>) | null = null;
    import("@tauri-apps/api/event").then((m) => (emit = m.emit));
    return useSettings.subscribe(() => void emit?.("settings-sync"));
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        search.current?.focus();
      } else if (e.key === "Escape" && q) setQ("");
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [q]);

  return (
    <QueryCtx.Provider value={q.trim()}>
      <div className="s-app">
        <aside className="s-side">
          <div className="s-lights" data-tauri-drag-region>
            <button className="l-close" onClick={() => win("close")} title="Cerrar">
              <X size={8} strokeWidth={3.4} />
            </button>
            <button className="l-min" onClick={() => win("minimize")} title="Minimizar">
              <Minus size={8} strokeWidth={3.4} />
            </button>
            <i />
          </div>
          <label className="s-search">
            <Search size={13} strokeWidth={2.4} />
            <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" spellCheck={false} />
            {q && (
              <button onClick={() => setQ("")}>
                <X size={10} strokeWidth={3} />
              </button>
            )}
          </label>
          <button className={"s-me" + (sec === "about" && !q ? " on" : "")} onClick={() => (setQ(""), setSec("about"))}>
            <img src="/icon.png" alt="" />
            <span>
              <b>Isla</b>
              <small>Tu notch para Windows</small>
            </span>
          </button>
          <nav>
            {SECTIONS.map((s) => (
              <button key={s.id} className={sec === s.id && !q ? "on" : ""} onClick={() => (setQ(""), setSec(s.id))}>
                {sec === s.id && !q && <motion.span layoutId="s-nav-pill" className="s-nav-pill" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
                <i style={{ "--c": s.color } as React.CSSProperties}>
                  <s.icon size={13} strokeWidth={2.3} />
                </i>
                <span>{s.label}</span>
              </button>
            ))}
          </nav>
        </aside>
        <main className="s-main">
          <header data-tauri-drag-region>
            {q ? (
              <>
                <h1 data-tauri-drag-region>Resultados</h1>
                <p data-tauri-drag-region>«{q.trim()}»</p>
              </>
            ) : (
              <>
                <h1 data-tauri-drag-region>{current.label}</h1>
                <p data-tauri-drag-region>{current.sub}</p>
              </>
            )}
          </header>
          {q ? (
            <div className="s-content s-results">
              {SECTIONS.map((s) => (
                <div key={s.id} className="s-hit-sec">
                  <button className="s-hit-head" onClick={() => (setQ(""), setSec(s.id))}>
                    <i style={{ "--c": s.color } as React.CSSProperties}>
                      <s.icon size={11} strokeWidth={2.4} />
                    </i>
                    {s.label}
                  </button>
                  <s.view />
                </div>
              ))}
              <div className="s-empty">Sin resultados</div>
            </div>
          ) : (
            <motion.div key={sec} className="s-content" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
              <current.view />
            </motion.div>
          )}
        </main>
      </div>
    </QueryCtx.Provider>
  );
}

function General() {
  const s = useS();
  const [auto, setAuto] = useState(false);
  useEffect(() => void call<boolean>("autostart_get").then((v) => setAuto(!!v)), []);
  return (
    <>
      <Group>
        <Row title="Iniciar con Windows" desc="Isla se abre sola al encender el PC" k="arranque autostart">
          <Toggle
            on={auto}
            onChange={(v) => {
              setAuto(v);
              void call("autostart_set", { on: v });
            }}
          />
        </Row>
        <Row title="Ocultar en pantalla completa" desc="Juegos, vídeos y presentaciones" k="fullscreen juego">
          <Toggle on={s.hideFullscreen} onChange={(hideFullscreen) => setS({ hideFullscreen })} />
        </Row>
        <Row title="Sonidos" desc="Para Pomodoro, tareas y agua" k="audio chime recordatorio">
          <Toggle on={s.sounds} onChange={(sounds) => setS({ sounds })} />
        </Row>
      </Group>
      <Group label="Atajos de teclado">
        <Row title="Abrir o cerrar el notch" k="atajo teclado shortcut">
          <Keys k={["Ctrl", "Alt", "Espacio"]} />
        </Row>
        <Row title="Portapapeles" k="atajo teclado shortcut">
          <Keys k={["Ctrl", "Alt", "V"]} />
        </Row>
        <Row title="Copiar texto de la pantalla" k="atajo teclado ocr">
          <Keys k={["Ctrl", "Alt", "T"]} />
        </Row>
      </Group>
    </>
  );
}

function Preview() {
  const s = useS();
  const look = usePet((p) => p.look);
  if (useContext(QueryCtx)) return null;
  const k = s.size === "auto" ? 1 : s.size;
  const w = (s.minimal ? 92 : 150) * k;
  const h = (s.minimal ? 18 : 22) * k;
  const float = s.style === "floating";
  return (
    <div className="s-preview">
      <div className="pv-wall" />
      <motion.div
        className={"pv-notch" + (float ? " float" : "") + (s.glass ? " glass" : "")}
        initial={false}
        animate={{ width: w, height: h, top: float ? 8 : 0, borderRadius: float ? h / 2 : `0 0 ${h * 0.55}px ${h * 0.55}px` }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        style={{ "--tint": s.glassTint / 100 } as React.CSSProperties}
      >
        {!float && (
          <>
            <i className="pv-sh l" />
            <i className="pv-sh r" />
          </>
        )}
        {s.mascot && !s.minimal && (
          <span className="pv-pet">
            <PetFace mood="happy" size={13 * k} look={look} />
          </span>
        )}
        <span className="pv-right">
          {s.ring !== "off" && (
            <svg viewBox="0 0 14 14" width={9 * k} height={9 * k}>
              <circle cx="7" cy="7" r="5" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="2.4" />
              <circle cx="7" cy="7" r="5" fill="none" stroke={s.ring === "water" ? "#64d2ff" : "#30d158"} strokeWidth="2.4" strokeDasharray="31.4" strokeDashoffset="10" transform="rotate(-90 7 7)" />
            </svg>
          )}
          {s.clock && !s.minimal && <span style={{ fontSize: 8 * k }}>10:08</span>}
        </span>
      </motion.div>
      <div className="pv-window">
        <i />
        <i />
        <i />
      </div>
      <div className="pv-bar">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className={i === 0 ? "win" : ""} />
        ))}
      </div>
    </div>
  );
}

function Notch() {
  const s = useS();
  const [mons, setMons] = useState<Mon[]>([]);
  useEffect(() => {
    call<Mon[]>("monitors").then((m) =>
      setMons(m ?? [{ name: "1", width: 2560, height: 1440, x: 0, y: 0, scale: 1.25, primary: true }, { name: "2", width: 1920, height: 1080, x: 2560, y: 0, scale: 1, primary: false }]),
    );
  }, []);
  const minX = Math.min(...mons.map((m) => m.x));
  const minY = Math.min(...mons.map((m) => m.y));
  const maxX = Math.max(...mons.map((m) => m.x + m.width));
  const maxY = Math.max(...mons.map((m) => m.y + m.height));
  const k = Math.min(420 / (maxX - minX || 1), 120 / (maxY - minY || 1));
  const selected = (m: Mon) => (s.monitor ? s.monitor === m.name : m.primary);
  return (
    <>
      <Preview />
      <Group>
        <Row title="Estilo" k="clasico flotante forma" below={
          <div className="s-picks two">
            {(["classic", "floating"] as const).map((v) => (
              <button key={v} className={"s-pick" + (s.style === v ? " on" : "")} onClick={() => setS({ style: v })}>
                <span className={"pk-art " + v}>
                  <i />
                </span>
                <b>{v === "classic" ? "Clásico" : "Flotante"}</b>
                <small>{v === "classic" ? "Unido al borde superior" : "Una píldora bajo el borde"}</small>
              </button>
            ))}
          </div>
        } />
        <Row title="Tamaño" k="escala grande pequeño" below={<Seg wide value={s.size} onChange={(size) => setS({ size })} options={[["auto", "Auto"], [1, "100%"], [1.15, "115%"], [1.3, "130%"], [1.5, "150%"]]} />} />
        <Row title="Abrir al" k="hover clic click">
          <Seg value={s.openOn} onChange={(openOn) => setS({ openOn })} options={[["hover", "Pasar el ratón"], ["click", "Hacer clic"]]} />
        </Row>
      </Group>
      <Group label="En reposo">
        <Row title="Notch mínimo" desc="Una píldora más pequeña cuando no suena nada" k="pildora compacto">
          <Toggle on={s.minimal} onChange={(minimal) => setS({ minimal })} />
        </Row>
        <Row title="Fecha y hora" k="reloj">
          <Toggle on={s.clock} onChange={(clock) => setS({ clock })} />
        </Row>
        <Row title="Anillo" desc="El pequeño círculo junto a la hora" k="bateria agua tareas progreso">
          <Seg
            value={s.ring}
            onChange={(ring) => setS({ ring })}
            options={[["auto", "Batería"], ["water", "Agua"], ["tasks", "Tareas"], ["off", "No"]]}
          />
        </Row>
      </Group>
      {mons.length > 1 && (
        <Group label="Pantalla">
          <Row title="Monitor" desc="Elige en qué pantalla vive el notch" k="pantalla display" below={
            <div className="s-monitors" style={{ height: (maxY - minY) * k + 24 }}>
              {mons.map((m, i) => (
                <button
                  key={m.name}
                  className={"s-mon" + (selected(m) ? " on" : "")}
                  style={{ left: `calc(50% - ${((maxX - minX) * k) / 2}px + ${(m.x - minX) * k}px)`, top: (m.y - minY) * k + 12, width: m.width * k - 8, height: m.height * k - 8 }}
                  onClick={() => setS({ monitor: m.primary ? null : m.name })}
                >
                  {selected(m) && <i className="s-mon-notch" />}
                  <b>{i + 1}</b>
                  <small>
                    {m.width}×{m.height}
                    {m.primary ? " · Principal" : ""}
                  </small>
                </button>
              ))}
            </div>
          } />
        </Group>
      )}
    </>
  );
}

function Appearance() {
  const s = useS();
  const name = ACCENTS.find(([c]) => c === s.accent)?.[1] ?? "";
  return (
    <>
      <Group>
        <Row title="Color de acento" desc={s.accent === "auto" ? "Automático: sigue la carátula de lo que suena" : name} k="color tema accent" below={
          <div className="s-accents">
            {ACCENTS.map(([c, label]) => (
              <button key={c} title={label} className={"s-acc" + (s.accent === c ? " on" : "") + (c === "auto" ? " auto" : "")} style={c === "auto" ? undefined : { background: c }} onClick={() => setS({ accent: c })}>
                {s.accent === c && <Check size={13} strokeWidth={3.2} />}
              </button>
            ))}
          </div>
        } />
      </Group>
      <Group label="Cristal">
        <Row title="Fondo de cristal" desc="Cristal esmerilado detrás del notch abierto" k="glass transparente blur">
          <Toggle on={s.glass} onChange={(glass) => setS({ glass })} />
        </Row>
        {s.glass && (
          <Row title="Oscuridad" k="tinte cristal" below={<Slider value={s.glassTint} min={0} max={100} step={5} onChange={(glassTint) => setS({ glassTint })} format={(v) => `${v}%`} />} />
        )}
      </Group>
      <Group label="Movimiento">
        <Row title="Velocidad" k="animacion rapida">
          <Seg value={s.speed} onChange={(speed) => setS({ speed })} options={[["normal", "Suave"], ["fast", "Rápida"]]} />
        </Row>
        <Row title="Desenfoque de movimiento" desc="El contenido se enfoca al abrirse" k="blur animacion">
          <Toggle on={s.motionBlur} onChange={(motionBlur) => setS({ motionBlur })} />
        </Row>
      </Group>
    </>
  );
}

function PageRow({ id, on }: { id: PageId; on: boolean }) {
  const controls = useDragControls();
  const P = PAGES[id];
  const pages = useS((s) => s.pages);
  return (
    <Reorder.Item value={pages.find((p) => p.id === id)!} dragListener={false} dragControls={controls} className={"s-page" + (on ? "" : " off")}>
      <span className="grip" onPointerDown={(e) => controls.start(e)}>
        <GripVertical size={14} />
      </span>
      <span className="s-page-ico">
        <P.icon size={14} strokeWidth={2.3} />
      </span>
      <span className="s-page-name">{P.label}</span>
      <Toggle on={on} onChange={(v) => setS({ pages: pages.map((p) => (p.id === id ? { ...p, on: v } : p)) })} />
    </Reorder.Item>
  );
}

const WIDGET_INFO: Record<WidgetId, string> = {
  weather: "Tiempo",
  pomodoro: "Pomodoro",
  battery: "Batería",
  water: "Agua",
  worldclock: "Reloj mundial",
  moon: "Luna",
  countdown: "Cuenta atrás",
  week: "Esta semana",
  notes: "Notas",
  timer: "Temporizador",
  controller: "Mando",
  games: "Tiempo de juego",
};

function cycle(tz: string, d: number) {
  const i = CITIES.findIndex((c) => c.tz === tz);
  return CITIES[(i + d + CITIES.length) % CITIES.length].tz;
}

function Pages() {
  const s = useS();
  const [slot, setSlot] = useState(0);
  const listHit = useHit("Páginas orden reordenar", s.pages.map((p) => PAGES[p.id].label).join(" "));
  return (
    <>
      {listHit && (
        <Group label="Páginas" foot="Arrastra para cambiar el orden">
          <Reorder.Group axis="y" values={s.pages} onReorder={(p) => setS({ pages: p })} className="s-pages">
            {s.pages.map((p) => (
              <PageRow key={p.id} id={p.id} on={p.on} />
            ))}
          </Reorder.Group>
        </Group>
      )}
      <Group label="Widgets">
        <Row title="Huecos" desc="Elige un hueco y después su widget" k={Object.values(WIDGET_INFO).join(" ")} below={
          <>
            <div className="s-slots">
              {s.widgets.map((w, i) => (
                <button key={i} className={"s-slot" + (slot === i ? " on" : "")} onClick={() => setSlot(i)}>
                  <small>{["Izquierda", "Centro", "Derecha"][i]}</small>
                  <b>{WIDGET_INFO[w]}</b>
                </button>
              ))}
            </div>
            <div className="s-wgrid">
              {(Object.keys(WIDGET_INFO) as WidgetId[]).map((id) => (
                <button key={id} className={s.widgets[slot] === id ? "on" : s.widgets.includes(id) ? "used" : ""} onClick={() => setS({ widgets: s.widgets.map((w, i) => (i === slot ? id : w)) })}>
                  {WIDGET_INFO[id]}
                </button>
              ))}
            </div>
          </>
        } />
        <Row title="Ciudad del tiempo" k="clima weather">
          <input className="s-field" defaultValue={s.city} onBlur={(e) => e.target.value.trim() && setS({ city: e.target.value.trim() })} />
        </Row>
        <Row title="Reloj mundial" k="zona horaria ciudad" below={
          <div className="s-inline">
            {(["clockA", "clockB"] as const).map((key) => (
              <div key={key} className="s-cycler">
                <button onClick={() => setS({ [key]: cycle(s[key], -1) })}>‹</button>
                <span>{cityName(s[key])}</span>
                <button onClick={() => setS({ [key]: cycle(s[key], 1) })}>›</button>
              </div>
            ))}
          </div>
        } />
        <Row title="Cuenta atrás" k="evento fecha" below={
          <div className="s-inline">
            <input className="s-field grow" defaultValue={s.countdownName} onBlur={(e) => setS({ countdownName: e.target.value || "Evento" })} />
            <input className="s-field" type="date" value={s.countdownDate} onChange={(e) => e.target.value && setS({ countdownDate: e.target.value })} />
          </div>
        } />
      </Group>
    </>
  );
}

function MusicSec() {
  const s = useS();
  return (
    <>
      <Group label="Volumen">
        <Row title="Solo la app que suena" desc="La barra de volumen baja Spotify o el navegador, no Discord ni el resto" k="spotify discord volumen app">
          <Toggle on={s.appVolume} onChange={(appVolume) => setS({ appVolume })} />
        </Row>
      </Group>
      <Group label="Letras" foot="Letras de LRCLIB, una base de datos de la comunidad">
        <Row title="Mostrar letras" k="lyrics karaoke">
          <Toggle on={s.lyrics} onChange={(lyrics) => setS({ lyrics })} />
        </Row>
        {s.lyrics && (
          <Row title="Adelantar letras" desc="Si las letras van un poco tarde" k="lyrics offset sincronizar" below={<Slider value={s.lyricsOffset} min={0} max={1500} step={100} onChange={(lyricsOffset) => setS({ lyricsOffset })} format={(v) => (v ? `${(v / 1000).toLocaleString("es-ES")} s` : "No")} />} />
        )}
      </Group>
    </>
  );
}

function Productivity() {
  const s = useS();
  const [url, setUrl] = useState(s.icalUrl);
  const L = (ml: number) => `${(ml / 1000).toLocaleString("es-ES", { maximumFractionDigits: 2 })} L`;
  return (
    <>
      <Group label="Tareas">
        <Row title="Avisar al empezar" k="recordatorio tarea">
          <Toggle on={s.remindStart} onChange={(remindStart) => setS({ remindStart })} />
        </Row>
        <Row title="Avisar al terminar" desc="Para tareas con rango, como 9:00–10:00" k="recordatorio tarea fin">
          <Toggle on={s.remindEnd} onChange={(remindEnd) => setS({ remindEnd })} />
        </Row>
        <Row title="Posponer" k="snooze">
          <Seg value={s.snoozeMin} onChange={(snoozeMin) => setS({ snoozeMin })} options={[[5, "5 min"], [10, "10 min"], [15, "15 min"]]} />
        </Row>
      </Group>
      <Group label="Calendario" foot="Google Calendar › Configuración › tu calendario › Dirección secreta en formato iCal">
        <Row title="La semana empieza" k="lunes domingo">
          <Seg value={s.weekStart} onChange={(weekStart) => setS({ weekStart })} options={[[1, "Lunes"], [0, "Domingo"]]} />
        </Row>
        <Row title="Google Calendar" desc={s.icalUrl ? "Conectado · solo lectura" : "Pega tu enlace iCal privado"} k="ical google eventos" below={
          <div className="s-inline">
            <input className="s-field grow" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value={url} onChange={(e) => setUrl(e.target.value)} />
            <button className="s-btn" onClick={() => setS({ icalUrl: url.trim() })}>
              {s.icalUrl && s.icalUrl === url.trim() ? "Guardado" : "Guardar"}
            </button>
          </div>
        } />
        <Row title="Avisar antes de cada evento" k="evento recordatorio">
          <Seg value={s.eventLeadMin} onChange={(eventLeadMin) => setS({ eventLeadMin })} options={[[5, "5"], [10, "10"], [15, "15"], [30, "30 min"]]} />
        </Row>
      </Group>
      <Group label="Pomodoro">
        <Row title="Concentración" k="pomodoro foco" below={<Slider value={s.focusMin} min={5} max={90} step={5} onChange={(focusMin) => setS({ focusMin })} format={(v) => `${v} min`} />} />
        <Row title="Descanso" k="pomodoro pausa" below={<Slider value={s.breakMin} min={1} max={30} step={1} onChange={(breakMin) => setS({ breakMin })} format={(v) => `${v} min`} />} />
      </Group>
      <Group label="Agua" foot="Los recordatorios suenan entre las 9:00 y las 22:00 si aún no llegas al objetivo">
        <Row title="Objetivo diario" k="agua beber" below={<Slider value={s.waterGoal} min={500} max={5000} step={250} onChange={(waterGoal) => setS({ waterGoal })} format={L} />} />
        <Row title="Tamaño del vaso" k="agua vaso ml" below={<Slider value={s.glassMl} min={100} max={1000} step={50} onChange={(glassMl) => setS({ glassMl })} format={(v) => `${v} ml`} />} />
        <Row title="Recordarme beber" k="agua recordatorio">
          <Seg value={s.waterRemind} onChange={(waterRemind) => setS({ waterRemind })} options={[[0, "No"], [30, "30 min"], [60, "1 h"], [90, "1,5 h"]]} />
        </Row>
      </Group>
    </>
  );
}

function Alerts() {
  const s = useS();
  const hud = s.hud;
  const t = (k: keyof St["hud"]) => (v: boolean) => setS({ hud: { ...hud, [k]: v } });
  return (
    <>
      <Group label="Notificaciones de Windows">
        <Row title="Mostrar en el notch" desc="Una píldora breve cuando llega algo" k="whatsapp discord mensajes">
          <Toggle on={s.notifications} onChange={(notifications) => setS({ notifications })} />
        </Row>
        <Row title="Vista previa del mensaje" desc="Apagado, tus mensajes quedan en privado" k="privacidad">
          <Toggle on={s.notifPreview} onChange={(notifPreview) => setS({ notifPreview })} />
        </Row>
      </Group>
      <Group label="Indicadores">
        <Row title="Volumen" k="hud">
          <Toggle on={hud.volume} onChange={t("volume")} />
        </Row>
        <Row title="Brillo" desc="En portátiles" k="hud">
          <Toggle on={hud.brightness} onChange={t("brightness")} />
        </Row>
        <Row title="Bloq Mayús" k="caps hud">
          <Toggle on={hud.caps} onChange={t("caps")} />
        </Row>
      </Group>
      <Group label="Conexiones">
        <Row title="Batería" desc="Al enchufar, desenchufar y con poca carga" k="cargador">
          <Toggle on={hud.battery} onChange={t("battery")} />
        </Row>
        <Row title="Wi‑Fi" desc="Al conectarse o desconectarse" k="wifi red internet">
          <Toggle on={hud.wifi} onChange={t("wifi")} />
        </Row>
        <Row title="Bluetooth" desc="Reconoce mandos, auriculares, teclados y ratones" k="mando xbox auriculares">
          <Toggle on={hud.bluetooth} onChange={t("bluetooth")} />
        </Row>
      </Group>
    </>
  );
}

function Shelf() {
  const s = useS();
  return (
    <>
      <Group label="Bandeja de archivos">
        <Row title="Empezar vacía" desc="Quita los archivos de la sesión anterior al iniciar" k="archivos drop">
          <Toggle on={s.shelfStartEmpty} onChange={(shelfStartEmpty) => setS({ shelfStartEmpty })} />
        </Row>
      </Group>
      <Group label="Portapapeles" foot="El historial se guarda solo en este PC">
        <Row title="Historial" desc="Lo que copias, listo para pegarlo otra vez" k="clipboard copiar">
          <Toggle on={s.clipHistory} onChange={(clipHistory) => setS({ clipHistory })} />
        </Row>
        {s.clipHistory && (
          <>
            <Row title="Guardar hasta" k="clipboard limite" below={<Slider value={s.clipMax} min={10} max={300} step={10} onChange={(clipMax) => setS({ clipMax })} format={(v) => `${v}`} />} />
            <Row title="Recordar tras reiniciar" k="clipboard persistir">
              <Toggle on={s.clipPersist} onChange={(clipPersist) => setS({ clipPersist })} />
            </Row>
          </>
        )}
      </Group>
      <Group label="OCR">
        <Row title="Copiar texto de la pantalla" desc="Selecciona una zona e Isla copia su texto" k="ocr captura">
          <Keys k={["Ctrl", "Alt", "T"]} />
        </Row>
      </Group>
    </>
  );
}

function PetSec() {
  const s = useS();
  const pet = usePet();
  const hit = useHit("Mascota nivel monedas", pet.look.name);
  return (
    <>
      {hit && (
        <div className="s-pet-hero">
          <PetFace mood={s.mascot ? "happy" : "sleep"} size={84} look={pet.look} />
          <div>
            <b>{pet.look.name || "Isla"}</b>
            <small>
              Nivel {level(pet.pet.xp)} · {pet.coins} monedas
            </small>
            <small className="dim">Viste, alimenta y juega con ella desde la pestaña Mascota del notch</small>
          </div>
        </div>
      )}
      <Group>
        <Row title="Mostrar en el notch" desc="Vive junto a la hora y reacciona a lo que haces" k="pou">
          <Toggle on={s.mascot} onChange={(mascot) => setS({ mascot })} />
        </Row>
        <Row title="Avisos" desc="Te avisa si tiene hambre, está sucia o se aburre" k="hambre recordatorio">
          <Toggle on={s.petNag} onChange={(petNag) => setS({ petNag })} />
        </Row>
      </Group>
    </>
  );
}

function About() {
  const [sure, setSure] = useState(false);
  return (
    <>
      <div className="s-about">
        <img src="/icon.png" alt="" />
        <b>Isla</b>
        <small>Versión 0.3</small>
      </div>
      <Group foot="Letras de LRCLIB · Tiempo de Open-Meteo">
        <Row title="Restablecer ajustes" desc="Vuelve a los valores de fábrica. Tus tareas y la mascota no se tocan">
          <button
            className={"s-btn" + (sure ? " danger" : "")}
            onClick={() => {
              if (!sure) return setSure(true);
              useSettings.getState().set(DEFAULTS);
              setSure(false);
            }}
          >
            {sure ? "¿Seguro?" : "Restablecer"}
          </button>
        </Row>
      </Group>
    </>
  );
}
