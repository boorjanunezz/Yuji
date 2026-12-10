use std::sync::atomic::{AtomicIsize, Ordering::Relaxed};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::{Emitter, PhysicalPosition, PhysicalSize, WebviewWindow};
use windows::Win32::Foundation::{HWND, POINT};
use windows::Win32::Graphics::Gdi::{
    CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, ReleaseDC, SelectObject, SetStretchBltMode, StretchBlt, BITMAPINFO,
    BITMAPINFOHEADER, BI_RGB, CAPTUREBLT, DIB_RGB_COLORS, HALFTONE, SRCCOPY,
};
use windows::Win32::UI::Shell::{SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN};
use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetForegroundWindow, SetForegroundWindow, SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE};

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

fn fullscreen_app() -> bool {
    unsafe { SHQueryUserNotificationState() }
        .map(|s| s == QUNS_BUSY || s == QUNS_RUNNING_D3D_FULL_SCREEN || s == QUNS_PRESENTATION_MODE)
        .unwrap_or(false)
}

pub fn start(window: WebviewWindow) {
    thread::spawn(move || {
        let me = hwnd_of(&window);
        let mut inside = false;
        let mut hidden = false;
        let mut tick = 0u32;
        loop {
            thread::sleep(Duration::from_millis(30));
            tick = tick.wrapping_add(1);

            let now = !hidden && cursor_inside();
            if now != inside {
                inside = now;
                let _ = window.set_ignore_cursor_events(!inside);
                let _ = window.emit("hover", inside);
            }

            let fg = unsafe { GetForegroundWindow() }.0 as isize;
            if fg != 0 && fg != me {
                LAST_FOREGROUND.store(fg, Relaxed);
            }

            if tick % 50 == 0 {
                let busy = LAYOUT.lock().unwrap().hide_fullscreen && fullscreen_app();
                if busy != hidden {
                    hidden = busy;
                    let _ = if busy { window.hide() } else { window.show() };
                }
                if target(&window).is_some_and(|t| t != *GEO.lock().unwrap()) {
                    place(&window);
                }
            }
        }
    });
}
