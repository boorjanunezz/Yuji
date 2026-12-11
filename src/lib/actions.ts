import { call } from "./bridge";
import { useUi } from "./store";

export function closeNotch() {
  const ui = useUi.getState();
  if (!ui.open) return;
  ui.setOpen(false);
  (document.activeElement as HTMLElement | null)?.blur();
  setTimeout(() => !useUi.getState().open && void call("release_focus"), 420);
}

export function shouldHoldOpen() {
  const ui = useUi.getState();
  const typing = document.activeElement instanceof HTMLInputElement && document.hasFocus();
  return typing || ui.draggingOut || ui.fileOver || ui.gameActive;
}

export async function copyText(text: string) {
  await call("clip_set", { text });
  useUi.getState().notify({ kind: "toast", icon: "copy", title: "Copiado", detail: text.replace(/\s+/g, " ").slice(0, 60) }, 1400);
}

export async function runOcr() {
  const ui = useUi.getState();
  if (ui.ocrBusy) return;
  closeNotch();
  ui.set({ ocrBusy: true });
  const text = await call<string | null>("ocr_snip").catch(() => null);
  ui.set({ ocrBusy: false });
  if (text === null) return;
  ui.notify(
    text
      ? { kind: "toast", icon: "scan", title: "Texto copiado", detail: text.replace(/\s+/g, " ").slice(0, 70) }
      : { kind: "toast", icon: "alert", title: "No encontré texto", detail: "Prueba con una zona más grande" },
    3200,
  );
}
