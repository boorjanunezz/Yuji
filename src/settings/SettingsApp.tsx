import { Reorder, useDragControls } from "motion/react";
import { useEffect, useState } from "react";
import {
  Bell, BellRing, CircleCheck, Contrast, Droplet, GripVertical, Inbox, Info, LayoutGrid, Monitor, Music, PanelsTopLeft, Settings, Timer,
} from "lucide-react";
import { call, isTauri, type Monitor as Mon } from "../lib/bridge";
import { ACCENTS, CITIES, cityName, DEFAULTS, useRootAccent, useSettings, type PageId, type Settings as St, type WidgetId } from "../lib/settings";
import { PAGES } from "../components/Panel";
import { Group, Row, Seg, Stepper, Toggle, clamp } from "./ui";

type Section = { id: string; label: string; icon: typeof Bell; color: string; view: () => React.JSX.Element };

const SECTIONS: Section[] = [
  { id: "general", label: "General", icon: Settings, color: "#8e8e93", view: General },
  { id: "display", label: "Pantalla", icon: Monitor, color: "#0a84ff", view: Display },
  { id: "pages", label: "Páginas", icon: PanelsTopLeft, color: "#5ac8fa", view: Pages },
  { id: "appearance", label: "Apariencia", icon: Contrast, color: "#48484a", view: Appearance },
  { id: "music", label: "Música y letras", icon: Music, color: "#ff375f", view: MusicSec },
  { id: "notifications", label: "Notificaciones", icon: Bell, color: "#ff453a", view: Notifs },
  { id: "widgets", label: "Widgets", icon: LayoutGrid, color: "#0a84ff", view: WidgetsSec },
  { id: "todo", label: "Tareas", icon: CircleCheck, color: "#30d158", view: Todo },
  { id: "pomodoro", label: "Pomodoro", icon: Timer, color: "#bf5af2", view: Pomodoro },
  { id: "water", label: "Agua", icon: Droplet, color: "#0a84ff", view: Water },
  { id: "shelf", label: "Bandeja", icon: Inbox, color: "#ff9f0a", view: Shelf },
  { id: "hud", label: "Avisos", icon: BellRing, color: "#30b0c7", view: Hud },
];

const useS = useSettings;
const setS = (p: Partial<St>) => useSettings.getState().set(p);

async function close() {
  if (!isTauri) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  void getCurrentWindow().close();
}

export function SettingsApp() {
  const [sec, setSec] = useState("general");
  useRootAccent();
  const current = [...SECTIONS, { id: "about", label: "Acerca de", icon: Info, color: "#8e8e93", view: About }].find((s) => s.id === sec)!;

  useEffect(() => {
    if (!isTauri) return;
    let emit: ((e: string) => Promise<void>) | null = null;
    import("@tauri-apps/api/event").then((m) => (emit = m.emit));
    return useSettings.subscribe(() => void emit?.("settings-sync"));
  }, []);

  return (
    <div className="settings">
      <aside>
        <div className="drag" data-tauri-drag-region>
          <button className="traffic" onClick={close} title="Cerrar" />
        </div>
        <div className="brand">
          <img src="/icon.png" alt="" />
          <div>
            <b>Isla</b>
            <span>Tu notch para Windows</span>
          </div>
        </div>
        <nav>
          {SECTIONS.map((s) => (
            <button key={s.id} className={sec === s.id ? "on" : ""} onClick={() => setSec(s.id)}>
              <i style={{ background: s.color }}>
                <s.icon size={13} strokeWidth={2.4} />
              </i>
              {s.label}
            </button>
          ))}
          <hr />
          <button className={sec === "about" ? "on" : ""} onClick={() => setSec("about")}>
            <i style={{ background: "#636366" }}>
              <Info size={13} strokeWidth={2.4} />
            </i>
            Acerca de
          </button>
        </nav>
      </aside>
      <main>
        <h1 data-tauri-drag-region>{current.label}</h1>
        <div className="content" key={sec}>
          <current.view />
        </div>
      </main>
    </div>
  );
}

function General() {
  const s = useS();
  const [auto, setAuto] = useState(false);
  useEffect(() => void call<boolean>("autostart_get").then((v) => setAuto(!!v)), []);
  return (
    <>
      <Group label="Inicio">
        <Row title="Iniciar con Windows">
          <Toggle
            on={auto}
            onChange={(v) => {
              setAuto(v);
              void call("autostart_set", { on: v });
            }}
          />
        </Row>
      </Group>
      <Group label="Notch">
        <Row
          title="Tamaño"
          desc="Se aplica al momento"
          below={<Seg wide value={s.size} onChange={(size) => setS({ size })} options={[["auto", "Auto"], [1, "100%"], [1.15, "115%"], [1.3, "130%"], [1.5, "150%"]]} />}
        />
        <Row title="Notch mínimo" desc="Una píldora más pequeña cuando no suena nada">
          <Toggle on={s.minimal} onChange={(minimal) => setS({ minimal })} />
        </Row>
        <Row title="Mascota" desc="Un pequeño amigo que vive en el notch">
          <Toggle on={s.mascot} onChange={(mascot) => setS({ mascot })} />
        </Row>
        <Row title="Fecha y hora" desc="La hora junto al anillo de estado">
          <Toggle on={s.clock} onChange={(clock) => setS({ clock })} />
        </Row>
      </Group>
      <Group label="Sonidos">
        <Row title="Sonidos de recordatorio" desc="Para Pomodoro, tareas y agua">
          <Toggle on={s.sounds} onChange={(sounds) => setS({ sounds })} />
        </Row>
      </Group>
      <Group label="Pantalla completa">
        <Row title="Ocultar en pantalla completa" desc="Juegos, vídeos y presentaciones">
          <Toggle on={s.hideFullscreen} onChange={(hideFullscreen) => setS({ hideFullscreen })} />
        </Row>
      </Group>
    </>
  );
}

function MiniNotch({ ring }: { ring: St["ring"] }) {
  const color = { auto: "#30d158", water: "#64d2ff", tasks: "#30d158", off: "" }[ring];
  return (
    <div className="mini-screen">
      <div className="mini-notch">
        {ring !== "off" && (
          <svg viewBox="0 0 14 14" width="11" height="11">
            <circle cx="7" cy="7" r="5" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="2.4" />
            <circle cx="7" cy="7" r="5" fill="none" stroke={color} strokeWidth="2.4" strokeDasharray="31.4" strokeDashoffset={ring === "water" ? 18 : 9} transform="rotate(-90 7 7)" />
          </svg>
        )}
        <span>10:08</span>
      </div>
    </div>
  );
}

function Display() {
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
  const k = Math.min(380 / (maxX - minX || 1), 150 / (maxY - minY || 1));
  const selected = (m: Mon) => (s.monitor ? s.monitor === m.name : m.primary);
  const rings: [St["ring"], string, string][] = [
    ["auto", "Auto", "Batería en portátiles"],
    ["water", "Agua", "El agua de hoy"],
    ["tasks", "Tareas", "Tareas hechas hoy"],
    ["off", "Apagado", "Sin anillo"],
  ];
  return (
    <>
      <Group label="Anillo junto al reloj">
        <div className="cards4">
          {rings.map(([v, t, d]) => (
            <button key={v} className={"pick" + (s.ring === v ? " on" : "")} onClick={() => setS({ ring: v })}>
              <MiniNotch ring={v} />
              <b>{t}</b>
              <span>{d}</span>
            </button>
          ))}
        </div>
      </Group>
      <Group label="Pantalla del notch">
        <Row title="Monitor" desc="Haz clic en una pantalla para mover el notch allí" />
        <div className="monitors" style={{ height: (maxY - minY) * k + 30 }}>
          {mons.map((m, i) => (
            <button
              key={m.name}
              className={"mon" + (selected(m) ? " on" : "")}
              style={{ left: (m.x - minX) * k + 12, top: (m.y - minY) * k + 14, width: m.width * k - 8, height: m.height * k - 8 }}
              onClick={() => setS({ monitor: m.primary ? null : m.name })}
            >
              {selected(m) && <i className="mon-notch" />}
              <b>{i + 1}</b>
              <span>
                {m.width}×{m.height}
                {m.primary ? " · Principal" : ""}
              </span>
            </button>
          ))}
        </div>
      </Group>
    </>
  );
}

function PageRow({ id, on }: { id: PageId; on: boolean }) {
  const controls = useDragControls();
  const P = PAGES[id];
  const pages = useS((s) => s.pages);
  return (
    <Reorder.Item value={pages.find((p) => p.id === id)!} dragListener={false} dragControls={controls} className={"page-row" + (on ? "" : " off")}>
      <span className="grip" onPointerDown={(e) => controls.start(e)}>
        <GripVertical size={15} />
      </span>
      <span className="page-ico">
        <P.icon size={14} strokeWidth={2.3} />
      </span>
      <span className="page-name">{P.label}</span>
      <Toggle on={on} onChange={(v) => setS({ pages: pages.map((p) => (p.id === id ? { ...p, on: v } : p)) })} />
    </Reorder.Item>
  );
}

function Pages() {
  const pages = useS((s) => s.pages);
  return (
    <>
      <p className="lead">El notch muestra estas páginas en este orden. Arrastra para reordenar.</p>
      <Group>
        <Reorder.Group axis="y" values={pages} onReorder={(p) => setS({ pages: p })} className="page-list">
          {pages.map((p) => (
            <PageRow key={p.id} id={p.id} on={p.on} />
          ))}
        </Reorder.Group>
      </Group>
    </>
  );
}

function Appearance() {
  const s = useS();
  return (
    <>
      <Group label="Estilo del notch">
        <div className="cards2">
          {(["classic", "floating"] as const).map((v) => (
            <button key={v} className={"pick big" + (s.style === v ? " on" : "")} onClick={() => setS({ style: v })}>
              <div className={"style-prev " + v}>
                <div className="sp-notch">
                  <i />
                  <span>10:08</span>
                </div>
              </div>
              <b>{v === "classic" ? "Clásico" : "Flotante"}</b>
              <span>{v === "classic" ? "Unido al borde superior" : "Flota justo debajo del borde"}</span>
            </button>
          ))}
        </div>
        <Row title="Cristal" desc="Cristal esmerilado detrás del notch abierto">
          <Toggle on={s.glass} onChange={(glass) => setS({ glass })} />
        </Row>
        <Row title="Color de acento" desc={s.accent === "auto" ? "Sigue la carátula de la música" : undefined}>
          <div className="accents">
            {ACCENTS.map(([c, label]) => (
              <button
                key={c}
                title={label}
                className={"acc-sw" + (s.accent === c ? " on" : "") + (c === "auto" ? " auto" : "")}
                style={c === "auto" ? undefined : { background: c }}
                onClick={() => setS({ accent: c })}
              />
            ))}
          </div>
        </Row>
        <Row title="Tinte del cristal">
          <Stepper label={`${s.glassTint}%`} onDec={() => setS({ glassTint: clamp(s.glassTint - 10, 0, 100) })} onInc={() => setS({ glassTint: clamp(s.glassTint + 10, 0, 100) })} />
        </Row>
      </Group>
      <Group label="Notch">
        <Row title="Abrir el notch">
          <Seg value={s.openOn} onChange={(openOn) => setS({ openOn })} options={[["hover", "Al pasar"], ["click", "Clic"]]} />
        </Row>
      </Group>
      <Group label="Movimiento">
        <Row title="Velocidad de animación">
          <Seg value={s.speed} onChange={(speed) => setS({ speed })} options={[["normal", "Normal"], ["fast", "Rápida"]]} />
        </Row>
        <Row title="Desenfoque de movimiento" desc="El contenido se enfoca al abrirse. Mejor en equipos recientes">
          <Toggle on={s.motionBlur} onChange={(motionBlur) => setS({ motionBlur })} />
        </Row>
      </Group>
    </>
  );
}

function MusicSec() {
  const s = useS();
  return (
    <Group label="Letras">
      <Row title="Mostrar letras" desc="De LRCLIB, una base de letras de la comunidad">
        <Toggle on={s.lyrics} onChange={(lyrics) => setS({ lyrics })} />
      </Row>
      <Row
        title="Adelantar letras"
        desc="Ayuda cuando las letras van un poco tarde"
        below={<Seg wide value={s.lyricsOffset} onChange={(lyricsOffset) => setS({ lyricsOffset })} options={[[0, "No"], [300, "0,3 s"], [600, "0,6 s"], [1000, "1 s"]]} />}
      />
    </Group>
  );
}

function Notifs() {
  const s = useS();
  return (
    <Group label="En el notch">
      <Row title="Mostrar notificaciones" desc="Una píldora breve cuando llega algo">
        <Toggle on={s.notifications} onChange={(notifications) => setS({ notifications })} />
      </Row>
      <Row title="Vista previa del mensaje" desc="Desactivado mantiene tus mensajes en privado">
        <Toggle on={s.notifPreview} onChange={(notifPreview) => setS({ notifPreview })} />
      </Row>
    </Group>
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

function WidgetsSec() {
  const s = useS();
  const [slot, setSlot] = useState(0);
  return (
    <>
      <Group label="Elige los widgets">
        <div className="slot-tabs">
          <Seg value={slot} onChange={setSlot} options={[[0, "Izquierda"], [1, "Centro"], [2, "Derecha"]]} />
        </div>
        <div className="wgrid">
          {(Object.keys(WIDGET_INFO) as WidgetId[]).map((id) => {
            const at = s.widgets.indexOf(id);
            return (
              <button
                key={id}
                className={"wtile" + (s.widgets[slot] === id ? " on" : "")}
                onClick={() => setS({ widgets: s.widgets.map((w, i) => (i === slot ? id : w)) })}
              >
                {at >= 0 && <em>{"ICD"[at]}</em>}
                {WIDGET_INFO[id]}
              </button>
            );
          })}
        </div>
      </Group>
      <Group label="Opciones">
        <Row title="Ciudad del tiempo">
          <input className="sfield" defaultValue={s.city} onBlur={(e) => e.target.value.trim() && setS({ city: e.target.value.trim() })} />
        </Row>
        <Row title="Reloj mundial, primera ciudad">
          <Stepper label={cityName(s.clockA)} onDec={() => setS({ clockA: cycle(s.clockA, -1) })} onInc={() => setS({ clockA: cycle(s.clockA, 1) })} />
        </Row>
        <Row title="Reloj mundial, segunda ciudad">
          <Stepper label={cityName(s.clockB)} onDec={() => setS({ clockB: cycle(s.clockB, -1) })} onInc={() => setS({ clockB: cycle(s.clockB, 1) })} />
        </Row>
        <Row title="Cuenta atrás">
          <div className="inline">
            <input className="sfield" defaultValue={s.countdownName} onBlur={(e) => setS({ countdownName: e.target.value || "Evento" })} />
            <input className="sfield date" type="date" value={s.countdownDate} onChange={(e) => e.target.value && setS({ countdownDate: e.target.value })} />
          </div>
        </Row>
      </Group>
    </>
  );
}

function Todo() {
  const s = useS();
  const [url, setUrl] = useState(s.icalUrl);
  return (
    <>
      <Group label="Recordatorios">
        <Row title="Cuando empieza una tarea">
          <Toggle on={s.remindStart} onChange={(remindStart) => setS({ remindStart })} />
        </Row>
        <Row title="Cuando se acaba el tiempo" desc="Para tareas con rango, como 9:00-10:00">
          <Toggle on={s.remindEnd} onChange={(remindEnd) => setS({ remindEnd })} />
        </Row>
        <Row title="Posponer">
          <Seg value={s.snoozeMin} onChange={(snoozeMin) => setS({ snoozeMin })} options={[[5, "5 min"], [10, "10 min"], [15, "15 min"]]} />
        </Row>
      </Group>
      <Group label="Calendario">
        <Row title="La semana empieza en">
          <Seg value={s.weekStart} onChange={(weekStart) => setS({ weekStart })} options={[[1, "Lunes"], [0, "Domingo"]]} />
        </Row>
        <Row title="Vista por defecto">
          <Seg value={s.calView} onChange={(calView) => setS({ calView })} options={[["month", "Mes"], ["week", "Semana"]]} />
        </Row>
      </Group>
      <Group label="Google Calendar">
        <Row
          title="Enlace del calendario"
          desc={s.icalUrl ? "Conectado · solo lectura" : "No conectado"}
          below={
            <div className="inline">
              <input className="sfield grow" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value={url} onChange={(e) => setUrl(e.target.value)} />
              <button className="sbtn" onClick={() => setS({ icalUrl: url.trim() })}>
                {s.icalUrl && s.icalUrl === url.trim() ? "Guardado" : "Guardar"}
              </button>
            </div>
          }
        />
        <Row title="Avisar antes de cada evento">
          <Seg value={s.eventLeadMin} onChange={(eventLeadMin) => setS({ eventLeadMin })} options={[[5, "5 min"], [10, "10 min"], [15, "15 min"], [30, "30 min"]]} />
        </Row>
        <p className="foot">Google Calendar › Configuración › tu calendario › Dirección secreta en formato iCal</p>
      </Group>
    </>
  );
}

function Pomodoro() {
  const s = useS();
  return (
    <Group label="Duración">
      <Row title="Concentración">
        <Stepper label={`${s.focusMin} min`} onDec={() => setS({ focusMin: clamp(s.focusMin - 5, 5, 120) })} onInc={() => setS({ focusMin: clamp(s.focusMin + 5, 5, 120) })} />
      </Row>
      <Row title="Descanso">
        <Stepper label={`${s.breakMin} min`} onDec={() => setS({ breakMin: clamp(s.breakMin - 1, 1, 30) })} onInc={() => setS({ breakMin: clamp(s.breakMin + 1, 1, 30) })} />
      </Row>
    </Group>
  );
}

function Water() {
  const s = useS();
  const L = (ml: number) => `${(ml / 1000).toLocaleString("es-ES", { maximumFractionDigits: 2 })} L`;
  return (
    <>
      <Group label="Objetivo">
        <Row title="Objetivo diario">
          <Stepper label={L(s.waterGoal)} onDec={() => setS({ waterGoal: clamp(s.waterGoal - 250, 500, 5000) })} onInc={() => setS({ waterGoal: clamp(s.waterGoal + 250, 500, 5000) })} />
        </Row>
        <Row title="Tamaño del vaso">
          <Stepper label={`${s.glassMl} ml`} onDec={() => setS({ glassMl: clamp(s.glassMl - 50, 100, 1000) })} onInc={() => setS({ glassMl: clamp(s.glassMl + 50, 100, 1000) })} />
        </Row>
      </Group>
      <Group label="Recordatorio">
        <Row title="Recordarme beber" desc="Entre las 9:00 y las 22:00, si aún no llegas al objetivo">
          <Seg value={s.waterRemind} onChange={(waterRemind) => setS({ waterRemind })} options={[[0, "No"], [30, "30 min"], [60, "1 h"], [90, "1,5 h"]]} />
        </Row>
      </Group>
    </>
  );
}

function Shelf() {
  const s = useS();
  return (
    <>
      <Group label="Bandeja">
        <Row title="Empezar con la bandeja vacía" desc="Los archivos de la sesión anterior se quitan al iniciar">
          <Toggle on={s.shelfStartEmpty} onChange={(shelfStartEmpty) => setS({ shelfStartEmpty })} />
        </Row>
      </Group>
      <Group label="Historial del portapapeles">
        <Row title="Historial del portapapeles" desc="El texto que copias, listo para pegarlo otra vez">
          <Toggle on={s.clipHistory} onChange={(clipHistory) => setS({ clipHistory })} />
        </Row>
        <Row title="Guardar hasta">
          <Stepper label={`${s.clipMax} elementos`} onDec={() => setS({ clipMax: clamp(s.clipMax - 10, 10, 300) })} onInc={() => setS({ clipMax: clamp(s.clipMax + 10, 10, 300) })} />
        </Row>
        <Row title="Recordar tras reiniciar" desc="Se guarda solo en este PC">
          <Toggle on={s.clipPersist} onChange={(clipPersist) => setS({ clipPersist })} />
        </Row>
      </Group>
      <Group label="OCR">
        <Row title="Copiar texto de la pantalla" desc="Selecciona una zona y Isla copia su texto">
          <span className="keys">
            <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>T</kbd>
          </span>
        </Row>
      </Group>
    </>
  );
}

function Hud() {
  const hud = useS((s) => s.hud);
  const t = (k: keyof St["hud"]) => (v: boolean) => setS({ hud: { ...hud, [k]: v } });
  return (
    <>
      <Group label="Indicadores">
        <Row title="Volumen">
          <Toggle on={hud.volume} onChange={t("volume")} />
        </Row>
        <Row title="Brillo" desc="En portátiles">
          <Toggle on={hud.brightness} onChange={t("brightness")} />
        </Row>
        <Row title="Bloq Mayús">
          <Toggle on={hud.caps} onChange={t("caps")} />
        </Row>
      </Group>
      <Group label="Avisos emergentes">
        <Row title="Batería" desc="Al enchufar, desenchufar y con batería baja">
          <Toggle on={hud.battery} onChange={t("battery")} />
        </Row>
        <Row title="Wi‑Fi" desc="Al conectarse o desconectarse">
          <Toggle on={hud.wifi} onChange={t("wifi")} />
        </Row>
        <Row title="Bluetooth" desc="Reconoce mandos, auriculares, teclados y ratones">
          <Toggle on={hud.bluetooth} onChange={t("bluetooth")} />
        </Row>
      </Group>
    </>
  );
}

function About() {
  return (
    <>
      <div className="about">
        <img src="/icon.png" alt="" />
        <b>Isla</b>
        <span>Versión 0.2 · uso personal</span>
      </div>
      <Group label="Atajos">
        <Row title="Abrir o cerrar el notch">
          <span className="keys">
            <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Espacio</kbd>
          </span>
        </Row>
        <Row title="Portapapeles">
          <span className="keys">
            <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>V</kbd>
          </span>
        </Row>
        <Row title="Copiar texto de la pantalla">
          <span className="keys">
            <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>T</kbd>
          </span>
        </Row>
      </Group>
      <Group>
        <Row title="Restablecer ajustes" desc="Vuelve a los valores por defecto">
          <button className="sbtn danger" onClick={() => useSettings.getState().set(DEFAULTS)}>
            Restablecer
          </button>
        </Row>
      </Group>
      <p className="foot center">Letras de LRCLIB · Tiempo de Open-Meteo</p>
    </>
  );
}
