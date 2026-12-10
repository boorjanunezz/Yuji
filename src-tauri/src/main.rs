#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod win;

use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewWindow,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const ALLOWED_HOSTS: [&str; 3] = ["https://lrclib.net/", "https://api.open-meteo.com/", "https://geocoding-api.open-meteo.com/"];

#[tauri::command]
fn set_hit_rect(x: f64, y: f64, w: f64, h: f64) {
    win::hit::set_rect(x, y, w, h);
}

#[tauri::command]
fn release_focus(window: WebviewWindow) {
    win::hit::release_focus(&window);
}

#[tauri::command]
fn media_state() -> win::media::MediaState {
    win::media::current()
}

#[tauri::command]
fn media_command(action: String) {
    win::media::send(match action.as_str() {
        "next" => win::media::Cmd::Next,
        "prev" => win::media::Cmd::Prev,
        _ => win::media::Cmd::Toggle,
    });
}

#[tauri::command]
fn media_seek(ms: i64) {
    win::media::send(win::media::Cmd::Seek(ms));
}

#[tauri::command]
fn battery() -> win::system::Battery {
    win::system::battery()
}

#[tauri::command]
fn clip_set(text: String) -> Result<(), String> {
    win::clip::set_text(text)
}

#[tauri::command]
async fn ocr_snip() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(win::clip::ocr_snip).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn http_get(url: String) -> Option<String> {
    if !ALLOWED_HOSTS.iter().any(|h| url.starts_with(h)) {
        return None;
    }
    tauri::async_runtime::spawn_blocking(move || win::http_get(&url).ok()).await.ok().flatten()
}

#[tauri::command]
fn drag_icon() -> String {
    use base64::Engine;
    format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(include_bytes!("../icons/64x64.png")))
}

fn focus_and_emit(app: &AppHandle, event: &str, payload: impl serde::Serialize + Clone) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_focus();
    }
    let _ = app.emit(event, payload);
}

fn tray(app: &tauri::App) -> tauri::Result<()> {
    let autostart = CheckMenuItem::with_id(app, "autostart", "Iniciar con Windows", true, app.autolaunch().is_enabled().unwrap_or(false), None::<&str>)?;
    let ocr = MenuItem::with_id(app, "ocr", "Copiar texto de la pantalla", true, Some("Ctrl+Alt+T"))?;
    let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&autostart, &ocr, &PredefinedMenuItem::separator(app)?, &quit])?;
    TrayIconBuilder::with_id("isla")
        .icon(app.default_window_icon().cloned().expect("icon"))
        .tooltip("Isla")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id.as_ref() {
            "autostart" => {
                let a = app.autolaunch();
                let _ = if a.is_enabled().unwrap_or(false) { a.disable() } else { a.enable() };
            }
            "ocr" => {
                let _ = app.emit("ocr", ());
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                focus_and_emit(tray.app_handle(), "toggle", ());
            }
        })
        .build(app)?;
    Ok(())
}

fn main() {
    let ctrl_alt = Some(Modifiers::CONTROL | Modifiers::ALT);
    let toggle = Shortcut::new(ctrl_alt, Code::Space);
    let clipboard = Shortcut::new(ctrl_alt, Code::KeyV);
    let ocr = Shortcut::new(ctrl_alt, Code::KeyT);

    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_drag::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, sc, ev| {
                    if ev.state() != ShortcutState::Pressed {
                        return;
                    }
                    if sc == &toggle {
                        focus_and_emit(app, "toggle", ());
                    } else if sc == &clipboard {
                        focus_and_emit(app, "show-tab", "clipboard");
                    } else if sc == &ocr {
                        let _ = app.emit("ocr", ());
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            set_hit_rect,
            release_focus,
            media_state,
            media_command,
            media_seek,
            battery,
            clip_set,
            ocr_snip,
            http_get,
            drag_icon
        ])
        .setup(move |app| {
            let window = app.get_webview_window("main").expect("main window");
            win::hit::place(&window);
            let _ = window.set_ignore_cursor_events(true);
            window.show()?;
            for sc in [toggle, clipboard, ocr] {
                let _ = app.global_shortcut().register(sc);
            }
            win::hit::start(window);
            win::media::start(app.handle().clone());
            win::system::start(app.handle().clone());
            win::clip::start(app.handle().clone());
            tray(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Isla");
}
