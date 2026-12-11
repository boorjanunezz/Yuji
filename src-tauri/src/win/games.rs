use serde_json::json;
use std::thread;
use std::time::Duration;
use windows::core::PWSTR;
use windows::Win32::Foundation::{CloseHandle, HWND};
use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId};

const NOT_GAMES: [&str; 14] = [
    "chrome", "msedge", "firefox", "opera", "brave", "vlc", "explorer", "applicationframehost", "mpc-hc64", "potplayermini64", "powerpnt", "obs64", "spotify", "isla",
];

const NAMES: [(&str, &str); 12] = [
    ("valorant-win64-shipping", "Valorant"),
    ("fortniteclient-win64-shipping", "Fortnite"),
    ("cs2", "Counter-Strike 2"),
    ("league of legends", "League of Legends"),
    ("rocketleague", "Rocket League"),
    ("r5apex", "Apex Legends"),
    ("r5apex_dx12", "Apex Legends"),
    ("gta5", "GTA V"),
    ("eldenring", "Elden Ring"),
    ("minecraft.windows", "Minecraft"),
    ("overwatch", "Overwatch 2"),
    ("fc25", "EA Sports FC 25"),
];

fn exe(hwnd: HWND) -> Option<String> {
    let mut pid = 0u32;
    unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    exe_of(pid)
}

pub fn exe_of(pid: u32) -> Option<String> {
    unsafe {
        let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = [0u16; 512];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut len).is_ok();
        let _ = CloseHandle(h);
        if !ok {
            return None;
        }
        let path = String::from_utf16_lossy(&buf[..len as usize]);
        let file = path.rsplit('\\').next()?.to_string();
        Some(file.trim_end_matches(".exe").trim_end_matches(".EXE").to_lowercase())
    }
}

fn title(hwnd: HWND) -> String {
    let mut buf = [0u16; 256];
    let n = unsafe { GetWindowTextW(hwnd, &mut buf) } as usize;
    String::from_utf16_lossy(&buf[..n]).trim().to_string()
}

fn game_name(hwnd: HWND) -> Option<String> {
    let exe = exe(hwnd);
    if let Some(e) = &exe {
        if NOT_GAMES.contains(&e.as_str()) {
            return None;
        }
        if let Some((_, n)) = NAMES.iter().find(|(k, _)| k == e) {
            return Some(n.to_string());
        }
    }
    let t = title(hwnd);
    if !t.is_empty() && t.chars().count() <= 40 {
        let mut c = t.chars();
        let first = c.next().unwrap();
        let rest: String = c.collect();
        return Some(if t.chars().all(|ch| !ch.is_lowercase()) { format!("{first}{}", rest.to_lowercase()) } else { t });
    }
    exe
}

pub fn start() {
    thread::spawn(|| loop {
        thread::sleep(Duration::from_secs(5));
        let fg = unsafe { GetForegroundWindow() };
        if fg.0.is_null() || !super::hit::is_fullscreen(fg.0 as isize) {
            continue;
        }
        if let Some(name) = game_name(fg) {
            super::system::emit_event("gametime", json!({ "name": name, "secs": 5 }));
        }
    });
}
