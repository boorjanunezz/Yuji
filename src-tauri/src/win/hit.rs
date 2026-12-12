use std::sync::atomic::{AtomicIsize, Ordering::Relaxed};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::{Emitter, PhysicalPosition, PhysicalSize, WebviewWindow};
use windows::Win32::Foundation::{HWND, POINT};
use windows::Win32::Graphics::Gdi::{
    CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, ReleaseDC, SelectObject, SetStretchBltMode, StretchBlt, BITMAPINFO,
    BITMAPINFOHEADER, BI_RGB, CAPTUREBLT, DIB_RGB_COLORS, HALFTONE, SRCCOPY, GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
use windows::Win32::UI::Shell::{SHQueryUserNotificationState, QUNS_PRESENTATION_MODE};
use windows::Win32::Foundation::RECT as WinRect;
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetCursorPos, IsWindowVisible, SetWindowPos, ShowWindow, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_HIDE, SW_SHOWNOACTIVATE, GetForegroundWindow, GetWindowRect, IsIconic, IsZoomed, SetForegroundWindow, SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
};

const WIN_W: f64 = 820.0;
const WIN_H: f64 = 440.0;

#[derive(Clone, Copy, PartialEq)]
struct Geo {
    x: i32,
    y: i32,
    w: u32,
    scale: f64,
}

pub struct Layout {
    pub monitor: Option<String>,
    pub scale: f64,
    pub hide_fullscreen: bool,
}

pub static LAYOUT: Mutex<Layout> = Mutex::new(Layout { monitor: None, scale: 1.0, hide_fullscreen: true });
static GEO: Mutex<Geo> = Mutex::new(Geo { x: 0, y: 0, w: 0, scale: 1.0 });
static RECT: Mutex<(f64, f64, f64, f64)> = Mutex::new((0.0, 0.0, 0.0, 0.0));
static LAST_FOREGROUND: AtomicIsize = AtomicIsize::new(0);

fn target(window: &WebviewWindow) -> Option<Geo> {
    let (name, zoom) = {
        let l = LAYOUT.lock().unwrap();
        (l.monitor.clone(), l.scale)
    };
    let chosen = name.and_then(|n| window.available_monitors().ok()?.into_iter().find(|m| m.name().is_some_and(|x| *x == n)));
    let m = match chosen {
        Some(m) => m,
        None => window.primary_monitor().ok()??,
    };
    let scale = m.scale_factor();
    let w = (WIN_W * zoom * scale).round() as u32;
    Some(Geo { x: m.position().x + (m.size().width as i32 - w as i32) / 2, y: m.position().y, w, scale })
}

pub fn place(window: &WebviewWindow) {
    let Some(g) = target(window) else { return };
    let zoom = LAYOUT.lock().unwrap().scale;
    let _ = window.set_size(PhysicalSize::new(g.w, (WIN_H * zoom * g.scale).round() as u32));
    let _ = window.set_position(PhysicalPosition::new(g.x, g.y));
    *GEO.lock().unwrap() = g;
}

pub fn set_rect(x: f64, y: f64, w: f64, h: f64) {
    *RECT.lock().unwrap() = (x, y, w, h);
}

pub fn capture(hwnd: isize, x: f64, y: f64, w: f64, h: f64) -> Vec<u8> {
    let g = *GEO.lock().unwrap();
    let (sx, sy) = (g.x + (x * g.scale) as i32, g.y + (y * g.scale) as i32);
    let (sw, sh) = ((w * g.scale) as i32, (h * g.scale) as i32);
    let (dw, dh) = ((sw / 4).max(1), (sh / 4).max(1));
    let mut buf = vec![0u8; (dw * dh * 4) as usize];
    unsafe {
        let me = HWND(hwnd as *mut _);
        if !IsWindowVisible(me).as_bool() {
            return Vec::new();
        }
        let _ = SetWindowDisplayAffinity(me, WDA_EXCLUDEFROMCAPTURE);
        thread::sleep(Duration::from_millis(60));
        let screen = GetDC(None);
        let mem = CreateCompatibleDC(Some(screen));
        let bmp = CreateCompatibleBitmap(screen, dw, dh);
        let old = SelectObject(mem, bmp.into());
        SetStretchBltMode(mem, HALFTONE);
        let _ = StretchBlt(mem, 0, 0, dw, dh, Some(screen), sx, sy, sw, sh, SRCCOPY | CAPTUREBLT);
        let _ = SetWindowDisplayAffinity(me, WDA_NONE);
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: dw,
                biHeight: -dh,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        GetDIBits(mem, bmp, 0, dh as u32, Some(buf.as_mut_ptr() as *mut _), &mut info, DIB_RGB_COLORS);
        SelectObject(mem, old);
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(mem);
        ReleaseDC(None, screen);
    }
    for px in buf.chunks_exact_mut(4) {
        px.swap(0, 2);
        px[3] = 255;
    }
    let mut out = Vec::with_capacity(8 + buf.len());
    out.extend((dw as u32).to_le_bytes());
    out.extend((dh as u32).to_le_bytes());
    out.extend(buf);
    out
}

pub fn hwnd_of(window: &WebviewWindow) -> isize {
    window.hwnd().map(|h| h.0 as isize).unwrap_or(0)
}

pub fn release_focus(window: &WebviewWindow) {
    let me = hwnd_of(window);
    unsafe {
        if GetForegroundWindow().0 as isize == me {
            let last = LAST_FOREGROUND.load(Relaxed);
            if last != 0 {
                let _ = SetForegroundWindow(HWND(last as *mut _));
            }
        }
    }
}

fn cursor_inside() -> bool {
    let mut p = POINT::default();
    if unsafe { GetCursorPos(&mut p) }.is_err() {
        return false;
    }
    let g = *GEO.lock().unwrap();
    let (x, y, w, h) = *RECT.lock().unwrap();
    let left = g.x as f64 + x * g.scale;
    let top = g.y as f64 + y * g.scale;
    let (px, py) = (p.x as f64, p.y as f64);
    px >= left && px < left + w * g.scale && py >= top && py < top + h * g.scale
}

fn drag_near(me: isize) -> bool {
    unsafe {
        if GetAsyncKeyState(VK_LBUTTON.0 as i32) as u16 & 0x8000 == 0 {
            return false;
        }
        let mut p = POINT::default();
        let mut r = WinRect::default();
        if GetCursorPos(&mut p).is_err() || GetWindowRect(HWND(me as *mut _), &mut r).is_err() {
            return false;
        }
        let band = (r.bottom - r.top).min(90);
        p.x >= r.left && p.x < r.right && p.y >= r.top && p.y < r.top + band
    }
}

#[derive(Clone, Copy, PartialEq, Default)]
struct Cover {
    fullscreen: bool,
    maximized: bool,
}

fn cover(me: isize, fg: isize) -> Option<Cover> {
    if fg == 0 || fg == me {
        return None;
    }
    unsafe {
        let fgw = HWND(fg as *mut _);
        let mut class = [0u16; 64];
        let n = GetClassNameW(fgw, &mut class) as usize;
        let class = String::from_utf16_lossy(&class[..n]);
        if matches!(class.as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd") || IsIconic(fgw).as_bool() {
            return Some(Cover::default());
        }
        let mon = MonitorFromWindow(HWND(me as *mut _), MONITOR_DEFAULTTONEAREST);
        if MonitorFromWindow(fgw, MONITOR_DEFAULTTONEAREST) != mon {
            return Some(Cover::default());
        }
        let mut mi = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
        let mut r = WinRect::default();
        if !GetMonitorInfoW(mon, &mut mi).as_bool() || GetWindowRect(fgw, &mut r).is_err() {
            return Some(Cover::default());
        }
        let m = mi.rcMonitor;
        let zoomed = IsZoomed(fgw).as_bool();
        let full = !zoomed && r.left <= m.left && r.top <= m.top && r.right >= m.right && r.bottom >= m.bottom;
        Some(Cover { fullscreen: full, maximized: zoomed || full })
    }
}

static ME: AtomicIsize = AtomicIsize::new(0);
pub static HIDDEN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

pub fn is_fullscreen(fg: isize) -> bool {
    cover(ME.load(Relaxed), fg).is_some_and(|c| c.fullscreen)
}

fn fullscreen_app() -> bool {
    unsafe { SHQueryUserNotificationState() }
        .map(|s| s == QUNS_PRESENTATION_MODE)
        .unwrap_or(false)
}

pub fn start(window: WebviewWindow) {
    thread::spawn(move || {
        let me = hwnd_of(&window);
        ME.store(me, Relaxed);
        let mut inside = false;
        let mut hovered = false;
        let mut hidden = false;
        let mut compact = false;
        let mut last_cover = Cover::default();
        let mut tick = 0u32;
        loop {
            thread::sleep(Duration::from_millis(30));
            tick = tick.wrapping_add(1);

            let fg_now = unsafe { GetForegroundWindow() }.0 as isize;
            let hov = !hidden && cursor_inside();
            let now = hov || (!hidden && fg_now != me && drag_near(me));
            if now != inside {
                inside = now;
                let _ = window.set_ignore_cursor_events(!inside);
            }
            if hov != hovered {
                hovered = hov;
                let _ = window.emit("hover", hovered);
            }

            let fg = unsafe { GetForegroundWindow() }.0 as isize;
            if fg != 0 && fg != me {
                LAST_FOREGROUND.store(fg, Relaxed);
            }

            if tick % 8 == 0 {
                if let Some(c) = cover(me, fg) {
                    last_cover = c;
                }
                let hide_full = LAYOUT.lock().unwrap().hide_fullscreen;
                let busy = hide_full && (last_cover.fullscreen || fullscreen_app());
                if last_cover.maximized != compact {
                    compact = last_cover.maximized;
                    let _ = window.emit("compact", compact);
                }
                if busy != hidden {
                    hidden = busy;
                    HIDDEN.store(busy, Relaxed);
                    unsafe {
                        let h = HWND(me as *mut _);
                        if busy {
                            let _ = ShowWindow(h, SW_HIDE);
                        } else {
                            let _ = ShowWindow(h, SW_SHOWNOACTIVATE);
                            let _ = SetWindowPos(h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                        }
                    }
                }
            }
            if tick % 50 == 0 {
                if !hidden {
                    unsafe {
                        let _ = SetWindowPos(HWND(me as *mut _), Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
                    }
                }
                if target(&window).is_some_and(|t| t != *GEO.lock().unwrap()) {
                    place(&window);
                }
            }
        }
    });
}
