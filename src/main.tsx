import "@fontsource-variable/inter";
import "./styles.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import { SettingsApp } from "./settings/SettingsApp";

const isSettings = new URLSearchParams(location.search).get("view") === "settings";
if (isSettings) {
  document.documentElement.classList.add("settings-doc");
  import("./settings/settings.css");
}

createRoot(document.getElementById("root")!).render(isSettings ? <SettingsApp /> : <App />);
