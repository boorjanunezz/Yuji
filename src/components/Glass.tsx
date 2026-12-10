import { useEffect, useRef } from "react";
import { call, isTauri } from "../lib/bridge";

type Rect = { w: number; h: number; top: number; scale: number };

export function Glass({ open, tint, rect }: { open: boolean; tint: number; rect: Rect }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    const c = ref.current!;
    if (!isTauri) {
      c.width = 70;
      c.height = 30;
      const g = c.getContext("2d")!;
      const grad = g.createLinearGradient(0, 0, 70, 30);
      grad.addColorStop(0, "#6d8fb8");
      grad.addColorStop(0.5, "#c9a0b8");
      grad.addColorStop(1, "#e8c49c");
      g.fillStyle = grad;
      g.fillRect(0, 0, 70, 30);
      return;
    }
    let alive = true;
    const layoutW = window.innerWidth / rect.scale;
    call<ArrayBuffer>("capture_behind", {
      x: ((layoutW - rect.w) / 2) * rect.scale,
      y: rect.top * rect.scale,
      w: rect.w * rect.scale,
      h: rect.h * rect.scale,
    }).then((buf) => {
      if (!alive || !buf || buf.byteLength < 8) return;
      const dv = new DataView(buf);
      const w = dv.getUint32(0, true);
      const h = dv.getUint32(4, true);
      const src = document.createElement("canvas");
      src.width = w;
      src.height = h;
      src.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(buf, 8, w * h * 4), w, h), 0, 0);
      const pad = 10;
      c.width = w + pad * 2;
      c.height = h + pad * 2;
      const g = c.getContext("2d")!;
      g.filter = "blur(7px) saturate(1.7)";
      g.drawImage(src, -pad, -pad, w + pad * 4, h + pad * 4);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  return (
    <div className={"glass" + (open ? " on" : "")} style={{ width: rect.w, height: rect.h, marginLeft: -rect.w / 2 }}>
      <canvas ref={ref} />
      <div className="tint" style={{ background: `rgba(18,18,20,${0.22 + (tint / 100) * 0.72})` }} />
    </div>
  );
}
