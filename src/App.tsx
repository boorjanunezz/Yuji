import { AnimatePresence, motion, type Transition } from "motion/react";
import { useEffect } from "react";
import { call, emitLocal, isTauri, on, type HudEvent, type Media, type DropEvent } from "./lib/bridge";
import { useUi, useData, todayKey, type Tab } from "./lib/store";
import { closeNotch, runOcr, shouldHoldOpen } from "./lib/actions";
import { Panel } from "./components/Panel";
import { Live } from "./components/Live";
import { Hud, ToastView } from "./components/Hud";

const SIZE = {
  idle: { w: 190, h: 32, r: 12 },
  live: { w: 316, h: 34, r: 14 },
  hud: { w: 360, h: 38, r: 17 },
  toast: { w: 420, h: 46, r: 21 },
  open: { w: 700, h: 296, r: 36 },
};
type Mode = keyof typeof SIZE;
const SHOULDER = 10;

const openSpring: Transition = { type: "spring", stiffness: 380, damping: 30, mass: 0.95 };
const closeSpring: Transition = { type: "spring", stiffness: 480, damping: 40 };

let hovering = false;
let hoverTimer: number | undefined;

function setHover(inside: boolean) {
  hovering = inside;
  clearTimeout(hoverTimer);
  const ui = useUi.getState();
  if (inside && !ui.open) hoverTimer = window.setTimeout(() => useUi.getState().setOpen(true), 110);
  if (!inside && ui.open) hoverTimer = window.setTimeout(() => !hovering && !shouldHoldOpen() && closeNotch(), 280);
}

function useBackend() {
  useEffect(() => {
    const ui = useUi.getState;
    const data = useData.getState;
    call<Media>("media_state").then((m) => m && ui().setMedia(m));
    const offs = [
      on<Media>("media", (m) => ui().setMedia(m)),
      on<HudEvent>("hud", (n) => ui().notify(n, 1500)),
      on<{ text: string }>("clipboard", ({ text }) => data().addClip(text)),
      on<boolean>("hover", setHover),
      on("toggle", () => (ui().open ? closeNotch() : ui().setOpen(true))),
      on<Tab>("show-tab", (t) => {
        data().setTab(t);
        ui().setOpen(true);
      }),
      on("ocr", runOcr),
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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeNotch();
    const onBlur = () => !hovering && closeNotch();
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);

    const tick = setInterval(() => ui().pomoTick(), 500);
    const remind = setInterval(() => {
      const d = new Date();
      const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      for (const t of data().tasks) {
        if (t.time === hm && !t.done && !t.notified && t.day <= todayKey()) {
          data().markNotified(t.id);
          ui().notify({ kind: "toast", icon: "bell", title: t.text, detail: t.time }, 8000);
        }
      }
    }, 10_000);

    return () => {
      offs.forEach((f) => f());
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onBlur);
      clearInterval(tick);
      clearInterval(remind);
    };
  }, []);
}

function useDemo() {
  useEffect(() => {
    if (isTauri) return;
    const q = new URLSearchParams(location.search);
    const ui = useUi.getState();
    const open = q.get("open");
    if (open) {
      useData.getState().setTab(open as Tab);
      ui.setOpen(true);
    }
    if (q.get("hud") === "volume") ui.notify({ kind: "volume", value: 0.62, muted: false }, 1e9);
    if (q.get("hud") === "caps") ui.notify({ kind: "caps", on: true }, 1e9);
    if (q.get("toast")) ui.notify({ kind: "toast", icon: "scan", title: "Texto copiado", detail: "Meet at Braga Street at 9 AM. Bring cash…" }, 1e9);
    if (q.get("live") === "0") ui.setMedia({ ...ui.media, playing: false });
    if (q.get("pomo")) ui.pomoToggle();
    if (q.get("seed")) {
      const d = useData.getState();
      if (!d.tasks.length) ["Planificar el sprint 09:00", "Llamada con el equipo 13:30", "Regar las plantas"].forEach(d.addTask);
      if (!d.clips.length)
        ["https://github.com/tauri-apps/tauri", "Reunión movida al jueves a las 16:00, sala Atlas", "ssh deploy@10.0.4.12", "Gracias por todo, ¡nos vemos pronto!", "#ff9f0a"].forEach(d.addClip);
      if (!d.shelf.length) d.addShelf(["C:\\Users\\me\\Desktop\\informe-q4.pdf", "C:\\Users\\me\\Downloads\\boceto.fig", "C:\\Users\\me\\Pictures\\notas.txt"]);
      useData.getState().toggleTask(useData.getState().tasks[0].id);
    }
  }, []);
}

export default function App() {
  const open = useUi((s) => s.open);
  const notice = useUi((s) => s.notice);
  const media = useUi((s) => s.media);
  const pomoRunning = useUi((s) => s.pomo.running);
  const ocrBusy = useUi((s) => s.ocrBusy);
  useBackend();
  useDemo();

  const live = (media.has && media.playing) || pomoRunning || ocrBusy;
  const mode: Mode = open ? "open" : notice ? (notice.kind === "toast" ? "toast" : "hud") : live ? "live" : "idle";
  const { w, h, r } = SIZE[mode];
  const spring = mode === "open" ? openSpring : closeSpring;
  const layerKey = mode === "hud" && notice ? `hud-${notice.kind}` : mode === "toast" && notice?.kind === "toast" ? `toast-${notice.title}` : mode;

  useEffect(() => {
    void call("set_hit_rect", { x: (window.innerWidth - w) / 2 - SHOULDER, y: 0, w: w + SHOULDER * 2, h: h + (mode === "idle" ? 4 : 2) });
  }, [mode, w, h]);

  return (
    <div className="stage">
      <motion.div
        className="notch"
        initial={false}
        animate={{ width: w, height: h }}
        transition={spring}
        onMouseEnter={() => !isTauri && setHover(true)}
        onMouseLeave={() => !isTauri && setHover(false)}
        onClick={() => !open && useUi.getState().setOpen(true)}
      >
        <i className="shoulder l" />
        <i className="shoulder r" />
        <motion.div
          className="island"
          initial={false}
          animate={{
            borderBottomLeftRadius: r,
            borderBottomRightRadius: r,
            boxShadow: open ? "0 22px 60px rgba(0,0,0,0.55)" : "0 0px 0px rgba(0,0,0,0)",
          }}
          transition={spring}
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={layerKey}
              className="layer"
              style={{ width: w, height: h, marginLeft: -w / 2 }}
              initial={{ opacity: 0, scale: 0.94, filter: "blur(8px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 0.28, delay: mode === "open" ? 0.07 : 0.04 } }}
              exit={{ opacity: 0, scale: 0.96, filter: "blur(6px)", transition: { duration: 0.14 } }}
            >
              {mode === "open" && <Panel />}
              {mode === "live" && <Live />}
              {mode === "hud" && notice && notice.kind !== "toast" && <Hud n={notice} />}
              {mode === "toast" && notice?.kind === "toast" && <ToastView t={notice} />}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </div>
  );
}
