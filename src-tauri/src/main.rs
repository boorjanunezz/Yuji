#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod win;

use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const ALLOWED_HOSTS: [&str; 6] = [
    "https://lrclib.net/",
    "https://api.open-meteo.com/",
    "https://geocoding-api.open-meteo.com/",
    "https://calendar.google.com/",
    "https://outlook.office365.com/",
    "https://outlook.live.com/",
];

const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";

#[derive(serde::Serialize)]
struct MonitorInfo {
    name: String,
    width: u32,
    height: u32,
    x: i32,
    y: i32,
    scale: f64,
    primary: bool,
}

#[tauri::command]
fn configure(window: WebviewWindow, monitor: Option<String>, scale: f64, hide_fullscreen: bool, notifications: bool) {
    {
        let mut l = win::hit::LAYOUT.lock().unwrap();
        l.monitor = monitor;
        l.scale = scale.clamp(0.6, 2.0);
        l.hide_fullscreen = hide_fullscreen;
    }
    #[cfg(feature = "notifications")]
    win::notifications::ENABLED.store(notifications, std::sync::atomic::Ordering::SeqCst);
    #[cfg(not(feature = "notifications"))]
    let _ = notifications;
    win::hit::place(&window);
}

#[tauri::command]
fn monitors(app: AppHandle) -> Vec<MonitorInfo> {
    let Some(w) = app.get_webview_window("main") else { return vec![] };
    let primary = w.primary_monitor().ok().flatten().and_then(|m| m.name().cloned());
    w.available_monitors()
        .unwrap_or_default()
        .into_iter()
        .map(|m| {
            let name = m.name().cloned().unwrap_or_default();
            MonitorInfo {
                primary: Some(&name) == primary.as_ref(),
                width: m.size().width,
                height: m.size().height,
                x: m.position().x,
                y: m.position().y,
                scale: m.scale_factor(),
                name,
            }
        })
        .collect()
}

#[tauri::command]
fn autostart_get(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn autostart_set(app: AppHandle, on: bool) {
    let a = app.autolaunch();
    let _ = if on { a.enable() } else { a.disable() };
}

#[tauri::command]
async fn open_settings(app: AppHandle) {
    show_settings(&app);
}

fn show_settings(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.unminimize();
        let _ = w.set_focus();
        return;
    }
    let _ = WebviewWindowBuilder::new(app, "settings", WebviewUrl::App("index.html?view=settings".into()))
        .title("Ajustes de Isla")
        .inner_size(860.0, 620.0)
        .resizable(false)
        .theme(Some(tauri::Theme::Dark))
        .effects(tauri::utils::config::WindowEffectsConfig { effects: vec![tauri::window::Effect::Mica], state: None, radius: None, color: None, ..Default::default() })
        .decorations(false)
        .transparent(true)
        .shadow(true)
        .center()
        .additional_browser_args(BROWSER_ARGS)
        .build();
}

#[tauri::command]
async fn capture_behind(window: WebviewWindow, x: f64, y: f64, w: f64, h: f64) -> tauri::ipc::Response {
    let hwnd = win::hit::hwnd_of(&window);
    let bytes = tauri::async_runtime::spawn_blocking(move || win::hit::capture(hwnd, x, y, w, h)).await.unwrap_or_default();
    tauri::ipc::Response::new(bytes)
}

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
fn media_mode(shuffle: Option<bool>, repeat: Option<i32>) {
    if let Some(s) = shuffle {
        win::media::send(win::media::Cmd::Shuffle(s));
    }
    if let Some(r) = repeat {
        win::media::send(win::media::Cmd::Repeat(r));
    }
}

#[tauri::command]
async fn volume_get() -> (f32, bool) {
    tauri::async_runtime::spawn_blocking(win::system::volume_get).await.unwrap_or((0.0, false))
}

#[tauri::command]
async fn app_volume_get(app: String) -> Option<(f32, bool)> {
    tauri::async_runtime::spawn_blocking(move || win::appvol::get(&app)).await.ok().flatten()
}

#[tauri::command]
async fn app_volume_set(app: String, value: f32, muted: Option<bool>) -> bool {
    tauri::async_runtime::spawn_blocking(move || win::appvol::set(&app, value, muted)).await.unwrap_or(false)
}

#[tauri::command]
async fn volume_set(value: f32, muted: Option<bool>) {
    let _ = tauri::async_runtime::spawn_blocking(move || win::system::volume_set(value, muted)).await;
}

#[tauri::command]
fn clip_files() -> Vec<String> {
    arboard::Clipboard::new()
        .and_then(|mut c| c.get().file_list())
        .map(|l| l.into_iter().map(|p| p.to_string_lossy().into_owned()).collect())
        .unwrap_or_default()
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
    let settings = MenuItem::with_id(app, "settings", "Ajustes…", true, None::<&str>)?;
    let ocr = MenuItem::with_id(app, "ocr", "Copiar texto de la pantalla", true, Some("Ctrl+Alt+T"))?;
    let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&settings, &ocr, &PredefinedMenuItem::separator(app)?, &quit])?;
    TrayIconBuilder::with_id("isla")
        .icon(app.default_window_icon().cloned().expect("icon"))
        .tooltip("Isla")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id.as_ref() {
            "settings" => show_settings(app),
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
            media_mode,
            clip_files,
            volume_get,
            volume_set,
            app_volume_get,
            app_volume_set,
            battery,
            clip_set,
            ocr_snip,
            http_get,
            drag_icon,
            configure,
            monitors,
            autostart_get,
            autostart_set,
            open_settings,
            capture_behind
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
            win::bluetooth::start();
            win::gamepad::start();
            win::spectrum::start();
            win::games::start();
            #[cfg(feature = "notifications")]
            win::notifications::start(app.handle().clone());
            tray(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Isla");
}
