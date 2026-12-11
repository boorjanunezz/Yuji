use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::sync::OnceLock;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CAPITAL};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetMessageW, SetWindowsHookExW, TranslateMessage, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL, WM_KEYDOWN, WM_KEYUP,
    WM_SYSKEYDOWN, WM_SYSKEYUP,
};

static APP: OnceLock<AppHandle> = OnceLock::new();
static CAPS_ON: AtomicBool = AtomicBool::new(false);
static CAPS_DOWN: AtomicBool = AtomicBool::new(false);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Battery {
    has_battery: bool,
    percent: f64,
    charging: bool,
    plugged: bool,
    secs_left: Option<u32>,
}

pub fn battery() -> Battery {
    let mut s = SYSTEM_POWER_STATUS::default();
    unsafe {
        let _ = GetSystemPowerStatus(&mut s);
    }
    Battery {
        has_battery: s.BatteryFlag & 128 == 0 && s.BatteryFlag != 255,
        percent: if s.BatteryLifePercent <= 100 { s.BatteryLifePercent as f64 } else { 0.0 },
        charging: s.BatteryFlag & 8 != 0,
        plugged: s.ACLineStatus == 1,
        secs_left: (s.BatteryLifeTime != u32::MAX).then_some(s.BatteryLifeTime),
    }
}

pub fn emit_event(name: &str, payload: serde_json::Value) {
    if let Some(app) = APP.get() {
        let _ = app.emit(name, payload);
    }
}

pub fn emit_popup(payload: serde_json::Value) {
    if let Some(app) = APP.get() {
        let _ = app.emit("popup", payload);
    }
}

fn wifi_ssid() -> Option<Option<String>> {
    use windows::Networking::Connectivity::NetworkInformation;
    let p = NetworkInformation::GetInternetConnectionProfile().ok()?;
    if !p.IsWlanConnectionProfile().ok()? {
        return Some(None);
    }
    let ssid = p.WlanConnectionProfileDetails().ok().and_then(|d| d.GetConnectedSsid().ok()).map(|s| s.to_string()).unwrap_or_default();
    Some(Some(ssid))
}

fn watch_power_and_wifi() {
    unsafe {
        let _ = windows::Win32::System::WinRT::RoInitialize(windows::Win32::System::WinRT::RO_INIT_MULTITHREADED);
    }
    let mut plugged: Option<bool> = None;
    let mut low_warned = 100.0;
    let mut wifi: Option<Option<Option<String>>> = None;
    loop {
        let b = battery();
        if b.has_battery {
            if plugged.is_some_and(|p| p != b.plugged) {
                emit_popup(json!({ "kind": "power", "plugged": b.plugged, "percent": b.percent, "low": false }));
            }
            plugged = Some(b.plugged);
            if b.plugged {
                low_warned = 100.0;
            } else {
                for level in [20.0, 10.0, 5.0] {
                    if b.percent <= level && low_warned > level {
                        low_warned = level;
                        emit_popup(json!({ "kind": "power", "plugged": false, "percent": b.percent, "low": true }));
                        break;
                    }
                }
            }
        }
        let now = wifi_ssid();
        if let Some(prev) = &wifi {
            if *prev != now {
                match (&now, prev) {
                    (Some(Some(ssid)), _) => emit_popup(json!({ "kind": "wifi", "ssid": ssid, "connected": true })),
                    (_, Some(Some(_))) => emit_popup(json!({ "kind": "wifi", "ssid": null, "connected": false })),
                    _ => {}
                }
            }
        }
        wifi = Some(now);
        thread::sleep(Duration::from_secs(3));
    }
}

fn emit_hud(payload: serde_json::Value) {
    if let Some(app) = APP.get() {
        let _ = app.emit("hud", payload);
    }
}

fn endpoint() -> windows::core::Result<IAudioEndpointVolume> {
    unsafe {
        let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        en.GetDefaultAudioEndpoint(eRender, eMultimedia)?.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)
    }
}

pub fn volume_get() -> (f32, bool) {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }
    endpoint()
        .map(|e| unsafe { (e.GetMasterVolumeLevelScalar().unwrap_or(0.0), e.GetMute().map(|b| b.as_bool()).unwrap_or(false)) })
        .unwrap_or((0.0, false))
}

pub fn volume_set(v: f32, muted: Option<bool>) {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        if let Ok(e) = endpoint() {
            let _ = e.SetMasterVolumeLevelScalar(v.clamp(0.0, 1.0), std::ptr::null());
            if let Some(m) = muted {
                let _ = e.SetMute(m, std::ptr::null());
            }
        }
    }
}

fn watch_volume() {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }
    let mut ep: Option<IAudioEndpointVolume> = None;
    let mut last: Option<(u32, bool)> = None;
    for tick in 0u64.. {
        thread::sleep(Duration::from_millis(70));
        if ep.is_none() || tick % 40 == 0 {
            ep = endpoint().ok();
        }
        let Some(e) = &ep else { continue };
        let (v, muted) = unsafe { (e.GetMasterVolumeLevelScalar().unwrap_or(0.0), e.GetMute().map(|b| b.as_bool()).unwrap_or(false)) };
        let cur = ((v * 100.0).round() as u32, muted);
        if last.is_some_and(|l| l != cur) {
            emit_hud(json!({ "kind": "volume", "value": v, "muted": muted }));
        }
        last = Some(cur);
    }
}

unsafe extern "system" fn keyboard_hook(code: i32, w: WPARAM, l: LPARAM) -> LRESULT {
    if code >= 0 {
        let k = &*(l.0 as *const KBDLLHOOKSTRUCT);
        if k.vkCode == VK_CAPITAL.0 as u32 {
            match w.0 as u32 {
                WM_KEYDOWN | WM_SYSKEYDOWN => {
                    if !CAPS_DOWN.swap(true, SeqCst) {
                        let on = !CAPS_ON.load(SeqCst);
                        CAPS_ON.store(on, SeqCst);
                        emit_hud(json!({ "kind": "caps", "on": on }));
                    }
                }
                WM_KEYUP | WM_SYSKEYUP => CAPS_DOWN.store(false, SeqCst),
                _ => {}
            }
        }
    }
    CallNextHookEx(None, code, w, l)
}

fn watch_caps() {
    unsafe {
        CAPS_ON.store(GetKeyState(VK_CAPITAL.0 as i32) & 1 != 0, SeqCst);
        let module = GetModuleHandleW(None).ok();
        if SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_hook), module.map(Into::into), 0).is_err() {
            return;
        }
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
}

#[derive(Deserialize)]
#[allow(non_camel_case_types, non_snake_case)]
struct WmiMonitorBrightnessEvent {
    Brightness: u8,
}

fn watch_brightness() {
    let Ok(con) = wmi::WMIConnection::with_namespace_path("ROOT\\WMI") else { return };
    let Ok(events) = con.notification::<WmiMonitorBrightnessEvent>() else { return };
    for e in events.flatten() {
        emit_hud(json!({ "kind": "brightness", "value": e.Brightness as f64 / 100.0, "muted": false }));
    }
}

pub fn start(app: AppHandle) {
    let _ = APP.set(app);
    thread::spawn(watch_volume);
    thread::spawn(watch_caps);
    thread::spawn(watch_brightness);
    thread::spawn(watch_power_and_wifi);
}
