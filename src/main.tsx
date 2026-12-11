import "@fontsource-variable/inter";
import "./styles.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import { SettingsApp } from "./settings/SettingsApp";

const isSettings = new URLSearchParams(location.search).get("view") === "settings";
if (isSettings) {
  document.documentElement.classList.add("settings-doc");
  import("./settings/settings.css");
  const uad = (navigator as Navigator & { userAgentData?: { getHighEntropyValues: (h: string[]) => Promise<{ platform?: string; platformVersion?: string }> } }).userAgentData;
  uad?.getHighEntropyValues(["platformVersion"]).then((v) => {
    if (v.platform === "Windows" && parseInt(v.platformVersion ?? "0") >= 13) document.documentElement.classList.add("mica");
  });
}

createRoot(document.getElementById("root")!).render(isSettings ? <SettingsApp /> : <App />);
