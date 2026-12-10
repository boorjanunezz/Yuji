import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ClipboardList, Inbox, LayoutGrid, Music2, ScanText } from "lucide-react";
import { useData, type Tab } from "../lib/store";
import { useNow } from "../lib/hooks";
import { runOcr } from "../lib/actions";
import { Music } from "../views/Music";
import { Today } from "../views/Today";
import { Widgets } from "../views/Widgets";
import { Clipboard } from "../views/Clipboard";
import { Shelf } from "../views/Shelf";

const TABS: { id: Tab; icon: typeof Music2; label: string }[] = [
  { id: "music", icon: Music2, label: "Música" },
  { id: "today", icon: CalendarDays, label: "Hoy" },
  { id: "widgets", icon: LayoutGrid, label: "Widgets" },
  { id: "clipboard", icon: ClipboardList, label: "Portapapeles" },
  { id: "shelf", icon: Inbox, label: "Bandeja" },
];

const VIEWS: Record<Tab, () => React.JSX.Element> = { music: Music, today: Today, widgets: Widgets, clipboard: Clipboard, shelf: Shelf };

export function Panel() {
  const tab = useData((s) => s.tab);
  const setTab = useData((s) => s.setTab);
  const now = new Date(useNow(10_000));
  const View = VIEWS[tab];
  const date = now.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(",", "");
  const time = now.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="panel">
      <header>
        <nav className="tabs">
          {TABS.map((t) => (
            <motion.button layout key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)} title={t.label} transition={{ type: "spring", stiffness: 500, damping: 38 }}>
              {tab === t.id && <motion.span layoutId="tab-pill" className="pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <t.icon size={15} strokeWidth={2.2} />
              {tab === t.id && (
                <motion.span className="lbl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }}>
                  {t.label}
                </motion.span>
              )}
            </motion.button>
          ))}
        </nav>
        <div className="right">
          <button className="icon-btn" title="Copiar texto de la pantalla · Ctrl+Alt+T" onClick={runOcr}>
            <ScanText size={15} strokeWidth={2.2} />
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
          initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -4, filter: "blur(4px)", transition: { duration: 0.1 } }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <View />
        </motion.main>
      </AnimatePresence>
    </div>
  );
}
