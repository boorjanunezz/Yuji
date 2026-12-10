import { useState } from "react";
import { ClipboardList, Pin, Search } from "lucide-react";
import { useData } from "../lib/store";
import { copyText } from "../lib/actions";

export const ago = (t: number) => {
  const m = Math.floor((Date.now() - t) / 60_000);
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(t).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
};

export function Clipboard() {
  const clips = useData((s) => s.clips);
  const { togglePin, clearClips } = useData.getState();
  const [q, setQ] = useState("");
  const list = (q ? clips.filter((c) => c.text.toLowerCase().includes(q.toLowerCase())) : clips).slice().sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.at - a.at);

  return (
    <div className="clips">
      <div className="clips-head">
        <label className="search">
          <Search size={13} strokeWidth={2.4} />
          <input placeholder="Buscar en el portapapeles" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="ghost-txt" onClick={clearClips}>
          Limpiar
        </button>
      </div>
      {list.length ? (
        <div className="clip-list">
          {list.map((c) => (
            <div key={c.id} className="clip" onClick={() => copyText(c.text)} title="Clic para copiar">
              <span className="clip-text">{c.text}</span>
              <span className="clip-meta">{ago(c.at)}</span>
              <button
                className={"pin" + (c.pinned ? " on" : "")}
                onClick={(e) => {
                  e.stopPropagation();
                  togglePin(c.id);
                }}
              >
                <Pin size={12} strokeWidth={2.4} fill={c.pinned ? "currentColor" : "none"} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty">
          <ClipboardList size={24} />
          <p>{q ? "Sin resultados" : "Aún no has copiado nada"}</p>
          <span>Lo que copies aparecerá aquí · Ctrl+Alt+V</span>
        </div>
      )}
    </div>
  );
}
