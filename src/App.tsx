import { AnimatePresence, motion, type Transition } from "motion/react";
import { useEffect } from "react";
import { call, emitLocal, isTauri, on, type Battery, type Controller, type DropEvent, type HudEvent, type Media, type Popup, type WinNotification } from "./lib/bridge";
import { useData, useUi, todayKey, uid, waterToday, type Tab, type Toast } from "./lib/store";
import { notchScale, S, useRootAccent, useSettings } from "./lib/settings";
import { closeNotch, runOcr, shouldHoldOpen } from "./lib/actions";
import { loadCalendar } from "./lib/ical";
import { chime } from "./lib/sound";
import { decay, usePet } from "./lib/pet";
import { Panel } from "./components/Panel";
import { Live } from "./components/Live";
import { Idle } from "./components/Idle";
import { Glass } from "./components/Glass";
import { Hud, ToastView } from "./components/Hud";

type Mode = "idle" | "live" | "hud" | "toast" | "open";
type Size = { w: number; h: number; r: number };
const SHOULDER = 10;
const FLOAT_TOP = 8;
export const OPEN: Size = { w: 700, h: 296, r: 36 };

function sizeFor(mode: Mode): Size {
  const s = S();
  const floating = s.style === "floating";
  switch (mode) {
    case "open":
      return floating ? { ...OPEN, r: 30 } : OPEN;
    case "live":
      return { w: 316, h: 34, r: floating ? 17 : 14 };
    case "hud":
      return { w: 360, h: 38, r: floating ? 19 : 17 };
    case "toast":
      return { w: 440, h: 46, r: floating ? 23 : 21 };
    default:
      if (s.minimal || useUi.getState().compact) return { w: 150, h: 26, r: floating ? 13 : 10 };
      return { w: s.clock || s.mascot ? 236 : 200, h: 32, r: floating ? 16 : 13 };
  }
}

function springs(): { open: Transition; close: Transition; fade: number } {
  const fast = S().speed === "fast";
  return {
    open: { type: "spring", stiffness: fast ? 620 : 380, damping: fast ? 40 : 30, mass: 0.95 },
    close: { type: "spring", stiffness: fast ? 760 : 480, damping: fast ? 50 : 40 },
    fade: fast ? 0.6 : 1,
  };
}

let hovering = false;
let hoverTimer: number | undefined;

function setHover(inside: boolean) {
  hovering = inside;
  clearTimeout(hoverTimer);
  const ui = useUi.getState();
  if (inside && !ui.open && S().glass) useUi.setState({ glassNonce: ui.glassNonce + 1 });
  if (inside && !ui.open && S().openOn === "hover" && !ui.compact) hoverTimer = window.setTimeout(() => useUi.getState().setOpen(true), 110);
  if (!inside && ui.open) hoverTimer = window.setTimeout(() => !hovering && !shouldHoldOpen() && closeNotch(), 160);
}

const hm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

const POPUP_ICON: Record<string, Toast["icon"]> = {
  gamepad: "gamepad",
  headphones: "headphones",
  keyboard: "keyboard",
  mouse: "mouse",
  phone: "phone",
  other: "bluetooth",
};

function popupToast(p: Popup): Toast | null {
  const hud = S().hud;
  if (p.kind === "bluetooth" && hud.bluetooth) {
    const what = p.device === "gamepad" ? "Mando" : p.device === "headphones" ? "Audio" : "Bluetooth";
    const pct = p.device === "gamepad" && p.connected ? useUi.getState().controller.percent : null;
    return {
      kind: "toast",
      icon: POPUP_ICON[p.device] ?? "bluetooth",
      title: p.name,
      detail: p.connected ? `${what} conectado${pct != null ? ` · ${pct} %` : ""}` : `${what} desconectado`,
    };
  }
  if (p.kind === "pad-low" && hud.bluetooth) return { kind: "toast", icon: "gamepad", title: `Mando con poca batería · ${p.percent} %`, detail: p.name };
  if (p.kind === "wifi" && hud.wifi)
    return p.connected
      ? { kind: "toast", icon: "wifi", title: p.ssid || "Wi‑Fi", detail: "Conectado" }
      : { kind: "toast", icon: "wifi-off", title: "Wi‑Fi", detail: "Desconectado" };
  if (p.kind === "power" && hud.battery) {
    if (p.low) return { kind: "toast", icon: "battery-low", title: `Batería baja · ${Math.round(p.percent)} %`, detail: "Conecta el cargador" };
    return { kind: "toast", icon: p.plugged ? "plug" : "unplug", title: p.plugged ? "Cargando" : "Con batería", detail: `${Math.round(p.percent)} %` };
  }
  return null;
}

function remind(t: Toast, ms = 9000) {
  chime();
  useUi.getState().notify(t, ms);
}

function checkReminders() {
  const s = S();
  const data = useData.getState();
  const now = new Date();
  const time = hm(now);
  const today = todayKey(now);
  for (const t of data.tasks) {
    if (t.done || t.day > today || (t.due && t.due !== today)) continue;
    const snooze = () => data.patchTask(t.id, { snoozeUntil: Date.now() + s.snoozeMin * 60_000 });
    const action = { label: `+${s.snoozeMin} min`, run: snooze };
    if (t.snoozeUntil && Date.now() >= t.snoozeUntil) {
      data.patchTask(t.id, { snoozeUntil: undefined });
      remind({ kind: "toast", icon: "bell", title: t.text, detail: "Recordatorio", action });
    } else if (s.remindStart && t.time === time && !t.notified) {
      data.patchTask(t.id, { notified: true });
      remind({ kind: "toast", icon: "bell", title: t.text, detail: t.end ? `${t.time} – ${t.end}` : t.time, action });
    } else if (s.remindEnd && t.end === time && !t.notifiedEnd) {
      data.patchTask(t.id, { notifiedEnd: true });
      remind({ kind: "toast", icon: "bell", title: t.text, detail: "Se acabó el tiempo", action: { label: "Hecho", run: () => data.toggleTask(t.id) } });
    }
  }
  for (const e of data.events) {
    if (e.allDay) continue;
    const lead = e.start - s.eventLeadMin * 60_000;
    if (now.getTime() >= lead && now.getTime() < lead + 60_000) {
      remind({ kind: "toast", icon: "calendar", title: e.title, detail: `en ${s.eventLeadMin} min · ${hm(new Date(e.start))}` });
    }
  }
  if (s.waterRemind && now.getHours() >= 9 && now.getHours() < 22) {
    const mins = now.getHours() * 60 + now.getMinutes();
    if (mins % s.waterRemind === 0 && waterToday(data.water) < s.waterGoal) {
      remind({ kind: "toast", icon: "water", title: "Hora de beber agua", detail: `${(waterToday(data.water) / 1000).toFixed(1)} de ${(s.waterGoal / 1000).toFixed(1)} L`, action: { label: `+${s.glassMl} ml`, run: () => data.drink(s.glassMl) } });
    }
  }
}

function petNag() {
  const pet = usePet.getState();
  const p = decay(pet.pet);
  if (p.sleeping || Date.now() - pet.nagAt < 3 * 3600_000) return;
  const why = p.hunger < 22 ? "tiene hambre" : p.clean < 22 ? "necesita un baño" : p.fun < 22 ? "se aburre" : "";
  if (!why) return;
  usePet.setState({ nagAt: Date.now() });
  remind({ kind: "toast", icon: "pet", title: `${pet.look.name || "Isla"} ${why}`, detail: `${pet.coins} monedas`, action: { label: "Ver", run: () => { useData.getState().setTab("pet"); useUi.getState().setOpen(true); } } });
}

function useBackend() {
  useEffect(() => {
    const ui = useUi.getState;
    const data = useData.getState;
    ui().pomoReset();
    call<Media>("media_state").then((m) => m && ui().setMedia(m));
    const offs = [
      on<Media>("media", (m) => ui().setMedia(m)),
      on<HudEvent>("hud", (n) => {
        if (n.kind === "volume") ui().set({ volume: { value: n.value, muted: n.muted } });
        if (S().hud[n.kind] && !ui().open) ui().notify(n, 1500);
      }),
      on<Controller>("controller", (c) => ui().set({ controller: c })),
      on<{ name: string; secs: number }>("gametime", ({ name, secs }) => data().addGame(name, secs)),
      on<Popup>("popup", (p) => {
        const t = popupToast(p);
        if (t) ui().notify(t, 3500);
      }),
      on<WinNotification>("notification", (n) => {
        if (!S().notifications) return;
        const item = { id: uid(), at: Date.now(), ...n };
        ui().set({ notifs: [item, ...ui().notifs].slice(0, 60) });
        const preview = S().notifPreview;
        ui().notify({ kind: "toast", icon: "app", letter: n.app.slice(0, 1).toUpperCase(), title: preview ? n.title || n.app : n.app, detail: preview ? n.body : "Nueva notificación" }, 4500);
      }),
      on<{ text: string }>("clipboard", ({ text }) => data().addClip(text)),
      on<boolean>("hover", setHover),
      on<boolean>("compact", (compact) => useUi.setState({ compact })),
      on("toggle", () => (ui().open ? closeNotch() : ui().setOpen(true))),
      on<Tab>("show-tab", (t) => {
        data().setTab(t);
        ui().setOpen(true);
      }),
      on("ocr", runOcr),
      on("settings-sync", () => useSettings.persist.rehydrate()),
      on<DropEvent>("drop", (e) => {
        if (e.type === "enter") {
          ui().set({ fileOver: true });
          data().setTab("shelf");
          ui().setOpen(true);
        } else if (e.type === "leave") {
          ui().set({ fileOver: false });
          if (!hovering) setHover(false);
        } else if (e.type === "drop") {
          ui().set({ fileOver: false });
          if (e.paths?.length) data().addShelf(e.paths);
        }
      }),
    ];
    if (isTauri) {
      import("@tauri-apps/api/webview").then(({ getCurrentWebview }) =>
        getCurrentWebview().onDragDropEvent((e) => {
          const p = e.payload;
          emitLocal("drop", { type: p.type, paths: "paths" in p ? p.paths : undefined });
        }),
      );
    }
    const onStorage = (e: StorageEvent) => e.key === "isla-settings" && useSettings.persist.rehydrate();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeNotch();
    const onBlur = () => !hovering && closeNotch();
    window.addEventListener("storage", onStorage);
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);

    const loadBattery = () => call<Battery>("battery").then((b) => b && ui().set({ battery: { has: b.hasBattery, pct: b.percent, charging: b.charging || b.plugged } }));
    loadBattery();
    const tick = setInterval(() => ui().pomoTick(), 500);
    let lastMinute = "";
    const minute = setInterval(() => {
      const m = hm(new Date());
      if (m === lastMinute) return;
      lastMinute = m;
      checkReminders();
      if (S().mascot && S().petNag) petNag();
      if (new Date().getMinutes() % 2 === 0) loadBattery();
    }, 5_000);

    return () => {
      offs.forEach((f) => f());
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onBlur);
      clearInterval(tick);
      clearInterval(minute);
    };
  }, []);
}

function useCalendar(url: string) {
  useEffect(() => {
    if (!url) return void useData.getState().setEvents([]);
    const run = () => loadCalendar(url).then((e) => e && useData.getState().setEvents(e));
    run();
    const id = setInterval(run, 15 * 60_000);
    return () => clearInterval(id);
  }, [url]);
}

function useDemo() {
  useEffect(() => {
    if (isTauri) return;
    const q = new URLSearchParams(location.search);
    const ui = useUi.getState();
    for (const [k, v] of q) if (k.startsWith("s.")) useSettings.getState().set({ [k.slice(2)]: v === "true" ? true : v === "false" ? false : isNaN(+v) ? v : +v });
    if (q.get("w")) useSettings.getState().set({ widgets: q.get("w")!.split(",") as never });
    const open = q.get("open");
    if (open) {
      useData.getState().setTab(open as Tab);
      ui.setOpen(true);
    }
    if (q.get("hud") === "volume") ui.notify({ kind: "volume", value: 0.62, muted: false }, 1e9);
    if (q.get("hud") === "caps") ui.notify({ kind: "caps", on: true }, 1e9);
    if (q.get("toast")) ui.notify({ kind: "toast", icon: "gamepad", title: "Xbox Wireless Controller", detail: "Mando conectado" }, 1e9);
    if (q.get("notif")) ui.notify({ kind: "toast", icon: "app", letter: "W", title: "WhatsApp", detail: "Nueva notificación" }, 1e9);
    if (q.get("live") === "0") ui.setMedia({ ...ui.media, has: false, playing: false });
    if (q.get("seed")) {
      const d = useData.getState();
      if (!d.tasks.length) ["Planificar el sprint 09:00-10:00", "Llamada con el equipo 13:30", "Regar las plantas"].forEach((t) => d.addTask(t));
      if (!d.clips.length) ["https://github.com/tauri-apps/tauri", "Reunión movida al jueves a las 16:00, sala Atlas", "ssh deploy@10.0.4.12", "Gracias por todo, ¡nos vemos pronto!", "#ff9f0a"].forEach(d.addClip);
      if (!d.shelf.length) d.addShelf(["C:\\Users\\me\\Desktop\\informe-q4.pdf", "C:\\Users\\me\\Downloads\\boceto.fig", "C:\\Users\\me\\Pictures\\notas.txt"]);
      if (!waterToday(d.water)) d.drink(1250);
      ui.set({
        notifs: [
          { id: "1", app: "WhatsApp", title: "Laura", body: "¿Quedamos a las 8?", at: Date.now() - 120_000 },
          { id: "2", app: "Outlook", title: "Revisión del diseño", body: "Mañana 10:00 · Sala Atlas", at: Date.now() - 3_600_000 },
          { id: "3", app: "Discord", title: "#general", body: "Nueva versión publicada 🎉", at: Date.now() - 7_200_000 },
        ],
      });
      const t = Date.now();
      d.setEvents([
        { id: "e1", title: "Revisión de diseño", start: t + 3_600_000, end: t + 5_400_000, allDay: false },
        { id: "e2", title: "Cumpleaños de Ana", start: new Date().setHours(0, 0, 0, 0) + 2 * 86_400_000, end: 0, allDay: true },
      ]);
    }
  }, []);
}

export default function App() {
  const st = useSettings();
  useRootAccent();
  const open = useUi((s) => s.open);
  const notice = useUi((s) => s.notice);
  const media = useUi((s) => s.media);
  const pomoRunning = useUi((s) => s.pomo.running);
  const ocrBusy = useUi((s) => s.ocrBusy);
  const compact = useUi((s) => s.compact);
  const glassy = useUi((s) => s.glassReady) && st.glass;
  useBackend();
  useDemo();
  useCalendar(st.icalUrl);

  const scale = notchScale(st.size);
  const floating = st.style === "floating";
  const top = floating ? FLOAT_TOP : 0;
  const live = !compact && ((media.has && media.playing) || pomoRunning || ocrBusy);
  const mode: Mode = open ? "open" : notice ? (notice.kind === "toast" ? "toast" : "hud") : live ? "live" : "idle";
  const { w, h, r } = sizeFor(mode);
  const sp = springs();
  const spring = mode === "open" ? sp.open : sp.close;
  const layerKey = mode === "hud" && notice ? `hud-${notice.kind}` : mode === "toast" && notice?.kind === "toast" ? `toast-${notice.title}-${notice.detail}` : mode;
  const blur = st.motionBlur ? { filter: "blur(8px)" } : {};
  const sharp = st.motionBlur ? { filter: "blur(0px)" } : {};

  useEffect(() => {
    document.documentElement.style.zoom = String(scale);
  }, [scale]);

  useEffect(() => {
    void call("configure", { monitor: st.monitor, scale, hideFullscreen: st.hideFullscreen, notifications: st.notifications });
  }, [st.monitor, scale, st.hideFullscreen, st.notifications]);

  useEffect(() => {
    const sh = floating ? 0 : SHOULDER;
    const layoutW = window.innerWidth / scale;
    void call("set_hit_rect", {
      x: ((layoutW - w) / 2 - sh) * scale,
      y: top * scale,
      w: (w + sh * 2) * scale,
      h: (h + (mode === "idle" ? 4 : 2)) * scale,
    });
  }, [mode, w, h, scale, top, floating]);

  return (
    <div className={"stage" + (floating ? " floating" : "")} style={{ paddingTop: top }}>
      <motion.div
        className={"notch" + (glassy ? " glassy" : "")}
        style={glassy ? ({ "--sh": `rgba(18,18,20,${0.22 + (st.glassTint / 100) * 0.72})` } as React.CSSProperties) : undefined}
        initial={false}
        animate={{ width: w, height: h }}
        transition={spring}
        onMouseEnter={() => !isTauri && setHover(true)}
        onMouseLeave={() => !isTauri && setHover(false)}
        onClick={() => !open && mode !== "toast" && useUi.getState().setOpen(true)}
      >
        {!floating && (
          <>
            <i className="shoulder l" />
            <i className="shoulder r" />
          </>
        )}
        <motion.div
          className={"island" + (open ? " is-open" : "") + (glassy ? " glassy" : "")}
          initial={false}
          animate={{
            borderBottomLeftRadius: r,
            borderBottomRightRadius: r,
            borderTopLeftRadius: floating ? r : 0,
            borderTopRightRadius: floating ? r : 0,
          }}
          transition={spring}
        >
          {st.glass && <Glass open={open} tint={st.glassTint} rect={{ w: OPEN.w, h: OPEN.h, top, scale }} />}
          <AnimatePresence initial={false}>
            <motion.div
              key={layerKey}
              className="layer"
              style={{ width: w, height: h, marginLeft: -w / 2 }}
              initial={{ opacity: 0, scale: 0.94, ...blur }}
              animate={{ opacity: 1, scale: 1, ...sharp, transition: { duration: 0.26 * sp.fade, delay: (mode === "open" ? 0.07 : 0.04) * sp.fade } }}
              exit={{ opacity: 0, ...blur, transition: { duration: 0.1 * sp.fade } }}
            >
              {mode === "open" && <Panel />}
              {mode === "live" && <Live />}
              {mode === "idle" && !st.minimal && !compact && <Idle />}
              {mode === "hud" && notice && notice.kind !== "toast" && <Hud n={notice} />}
              {mode === "toast" && notice?.kind === "toast" && <ToastView t={notice} />}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </div>
  );
}
