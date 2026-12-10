import { Bell } from "lucide-react";
import { useUi } from "../lib/store";
import { useSettings } from "../lib/settings";
import { ago } from "./Clipboard";

const HUES = [210, 140, 30, 280, 350, 180, 50];
const hue = (s: string) => HUES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];

export function Notifications() {
  const list = useUi((s) => s.notifs);
  const preview = useSettings((s) => s.notifPreview);
  const enabled = useSettings((s) => s.notifications);

  if (!list.length)
    return (
      <div className="empty">
        <Bell size={24} />
        <p>Sin notificaciones</p>
        <span>{enabled ? "Las notificaciones de Windows aparecerán aquí" : "Actívalas en Ajustes › Notificaciones"}</span>
      </div>
    );

  return (
    <div className="notifs">
      <div className="notifs-head">
        <span className="h">Recientes</span>
        <button className="ghost-txt" onClick={() => useUi.getState().set({ notifs: [] })}>
          Borrar
        </button>
      </div>
      <div className="notif-list">
        {list.map((n) => (
          <div key={n.id} className="notif">
            <span className="avatar" style={{ background: `hsl(${hue(n.app)} 70% 45%)` }}>
              {n.app.slice(0, 1).toUpperCase()}
            </span>
            <div className="notif-body">
              <div className="notif-top">
                <b>{n.app}</b>
                <span>{ago(n.at)}</span>
              </div>
              {preview ? (
                <div className="notif-text">
                  <span className="nt">{n.title}</span> {n.body}
                </div>
              ) : (
                <div className="notif-text muted">Vista previa oculta</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
