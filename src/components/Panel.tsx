import { AnimatePresence, motion } from "motion/react";
import { Bell, CalendarDays, ClipboardList, Droplet, Inbox, LayoutGrid, Music2, PawPrint, ScanText, Settings2 } from "lucide-react";
import { useData } from "../lib/store";
import { useSettings, type PageId } from "../lib/settings";
import { useNow } from "../lib/hooks";
import { runOcr, closeNotch } from "../lib/actions";
import { call } from "../lib/bridge";
import { Music } from "../views/Music";
import { Today } from "../views/Today";
import { Widgets } from "../views/Widgets";
import { Clipboard } from "../views/Clipboard";
import { Shelf } from "../views/Shelf";
import { Water } from "../views/Water";
import { Notifications } from "../views/Notifications";
import { PetView } from "../views/Pet";

export const PAGES: Record<PageId, { icon: typeof Music2; label: string; view: () => React.JSX.Element }> = {
  music: { icon: Music2, label: "Música", view: Music },
  today: { icon: CalendarDays, label: "Hoy", view: Today },
  widgets: { icon: LayoutGrid, label: "Widgets", view: Widgets },
  water: { icon: Droplet, label: "Agua", view: Water },
  pet: { icon: PawPrint, label: "Mascota", view: PetView },
  notifications: { icon: Bell, label: "Avisos", view: Notifications },
  clipboard: { icon: ClipboardList, label: "Portapapeles", view: Clipboard },
  shelf: { icon: Inbox, label: "Bandeja", view: Shelf },
};

export function Panel() {
  const pages = useSettings((s) => s.pages).filter((p) => p.on);
  const blur = useSettings((s) => s.motionBlur);
  const fast = useSettings((s) => s.speed === "fast");
  const stored = useData((s) => s.tab);
  const setTab = useData((s) => s.setTab);
  const tab = pages.some((p) => p.id === stored) ? stored : (pages[0]?.id ?? "today");
  const now = new Date(useNow(10_000));
  const View = PAGES[tab].view;
  const date = now.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(",", "");
  const time = now.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  const spring = { type: "spring", stiffness: 500, damping: 38 } as const;
  const f = blur ? "blur(4px)" : "blur(0px)";

  return (
    <div className="panel">
      <header>
        <nav className="tabs">
          {pages.map(({ id }) => {
            const P = PAGES[id];
            return (
              <motion.button layout key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)} title={P.label} transition={spring}>
                {tab === id && <motion.span layoutId="tab-pill" className="pill" transition={spring} />}
                <P.icon size={15} strokeWidth={2.2} />
                {tab === id && (
                  <motion.span className="lbl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }}>
                    {P.label}
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </nav>
        <div className="right">
          <button className="icon-btn" title="Copiar texto de la pantalla · Ctrl+Alt+T" onClick={runOcr}>
            <ScanText size={15} strokeWidth={2.2} />
          </button>
          <button
            className="icon-btn"
            title="Ajustes"
            onClick={() => {
              closeNotch();
              void call("open_settings");
            }}
          >
            <Settings2 size={15} strokeWidth={2.2} />
          </button>
          <span className="clock">
            {date}
            <b>{time}</b>
          </span>
        </div>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={tab}
          initial={{ opacity: 0, y: 8, filter: f }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -4, filter: f, transition: { duration: 0.1 } }}
          transition={{ duration: fast ? 0.14 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <View />
        </motion.main>
      </AnimatePresence>
    </div>
  );
}
