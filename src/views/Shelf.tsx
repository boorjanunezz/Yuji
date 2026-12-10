import { useEffect, useRef } from "react";
import { ClipboardPaste, Inbox, Plus, X } from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { openPath, revealItemInDir } from "@tauri-apps/plugin-opener";
import { startDrag } from "@crabnebula/tauri-plugin-drag";
import { call, isTauri } from "../lib/bridge";
import { useData, useUi, type ShelfItem } from "../lib/store";
import { closeNotch } from "../lib/actions";

const IMG = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif"]);

export function Shelf() {
  const shelf = useData((s) => s.shelf);
  const fileOver = useUi((s) => s.fileOver);
  const { removeShelf, clearShelf } = useData.getState();
  const down = useRef<{ x: number; y: number } | null>(null);
  const paste = async () => {
    const files = await call<string[]>("clip_files").catch(() => []);
    if (files?.length) useData.getState().addShelf(files);
    else useUi.getState().notify({ kind: "toast", icon: "copy", title: "No hay archivos copiados", detail: "Copia archivos en el Explorador (Ctrl+C)" }, 2200);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.ctrlKey && e.key.toLowerCase() === "v" && void paste();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const drag = async (f: ShelfItem) => {
    if (!isTauri) return;
    useUi.getState().set({ draggingOut: true });
    const icon = IMG.has(f.ext) ? f.path : await call<string>("drag_icon");
    startDrag({ item: [f.path], icon }, (r) => {
      useUi.getState().set({ draggingOut: false });
      if (r.result === "Dropped") closeNotch();
    }).catch(() => useUi.getState().set({ draggingOut: false }));
  };

  if (!shelf.length)
    return (
      <div className={"drop" + (fileOver ? " over" : "")}>
        <Inbox size={24} />
        <p>{fileOver ? "Suelta para guardar" : "Arrastra archivos aquí"}</p>
        <span>Déjalos un momento y luego arrástralos a donde quieras</span>
        <button className="pill-btn shelf-paste" onClick={paste}>
          <ClipboardPaste size={12} /> Pegar archivos copiados
        </button>
      </div>
    );

  return (
    <div className={"shelf" + (fileOver ? " over" : "")}>
      <div className="shelf-grid">
        {shelf.map((f) => (
          <div
            key={f.path}
            className="file"
            title={f.path}
            onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
            onPointerMove={(e) => {
              if (!down.current || e.buttons !== 1) return;
              if (Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 5) {
                down.current = null;
                void drag(f);
              }
            }}
            onPointerUp={() => (down.current = null)}
            onDoubleClick={() => isTauri && openPath(f.path)}
            onContextMenu={(e) => {
              e.preventDefault();
              if (isTauri) void revealItemInDir(f.path);
            }}
          >
            <div className="thumb">{IMG.has(f.ext) && isTauri ? <img src={convertFileSrc(f.path)} draggable={false} /> : <span className="ext">{f.ext || "•••"}</span>}</div>
            <span className="fname">{f.name}</span>
            <button className="x" onPointerDown={(e) => e.stopPropagation()} onClick={() => removeShelf(f.path)}>
              <X size={10} strokeWidth={3} />
            </button>
          </div>
        ))}
        <div className="file more">
          <Plus size={18} />
          Suelta más
        </div>
      </div>
      <div className="shelf-foot">
        <span>Arrastra para soltar · doble clic abre · clic derecho muestra la carpeta</span>
        <button className="ghost-txt" onClick={paste}>
          Pegar
        </button>
        <button className="ghost-txt" onClick={clearShelf}>
          Vaciar
        </button>
      </div>
    </div>
  );
}
