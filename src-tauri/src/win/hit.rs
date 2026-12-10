use std::sync::atomic::{AtomicIsize, Ordering::Relaxed};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::{Emitter, PhysicalPosition, PhysicalSize, WebviewWindow};
use windows::Win32::Foundation::{HWND, POINT};
use windows::Win32::UI::Shell::{SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN};
use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetForegroundWindow, SetForegroundWindow};

const WIN_W: f64 = 820.0;
const WIN_H: f64 = 440.0;

#[derive(Clone, Copy, PartialEq)]
struct Geo {
    x: i32,
    y: i32,
    w: u32,
    scale: f64,
}

static GEO: Mutex<Geo> = Mutex::new(Geo { x: 0, y: 0, w: 0, scale: 1.0 });
static RECT: Mutex<(f64, f64, f64, f64)> = Mutex::new((0.0, 0.0, 0.0, 0.0));
static LAST_FOREGROUND: AtomicIsize = AtomicIsize::new(0);

fn target(window: &WebviewWindow) -> Option<Geo> {
    let m = window.primary_monitor().ok()??;
    let scale = m.scale_factor();
    let w = (WIN_W * scale).round() as u32;
    Some(Geo { x: m.position().x + (m.size().width as i32 - w as i32) / 2, y: m.position().y, w, scale })
}

pub fn place(window: &WebviewWindow) {
    let Some(g) = target(window) else { return };
    let _ = window.set_size(PhysicalSize::new(g.w, (WIN_H * g.scale).round() as u32));
    let _ = window.set_position(PhysicalPosition::new(g.x, g.y));
    *GEO.lock().unwrap() = g;
}

pub fn set_rect(x: f64, y: f64, w: f64, h: f64) {
    *RECT.lock().unwrap() = (x, y, w, h);
}

fn hwnd_of(window: &WebviewWindow) -> isize {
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
                let busy = fullscreen_app();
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
