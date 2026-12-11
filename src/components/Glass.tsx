import { useEffect, useRef, useState } from "react";
import { call, isTauri } from "../lib/bridge";
import { useUi } from "../lib/store";

type Rect = { w: number; h: number; top: number; scale: number };

export function Glass({ open, tint, rect }: { open: boolean; tint: number; rect: Rect }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const nonce = useUi((s) => s.glassNonce);
  const last = useRef(0);

  useEffect(() => {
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
      setReady(true);
      useUi.setState({ glassReady: true });
      return;
    }
    let alive = true;
    const grab = () => {
    if (document.hidden || Date.now() - last.current < 1500) return;
    last.current = Date.now();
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
      setReady(true);
      useUi.setState({ glassReady: true });
    });
    };
    grab();
    const id = open ? 0 : window.setInterval(grab, 6000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [open, rect.scale, rect.top, nonce]);

  return (
    <div className={"glass" + (ready ? " on" : "")} style={{ width: rect.w, height: rect.h, marginLeft: -rect.w / 2 }}>
      <canvas ref={ref} />
      <div className="tint" style={{ background: `rgba(18,18,20,${0.22 + (tint / 100) * 0.72})` }} />
    </div>
  );
}
