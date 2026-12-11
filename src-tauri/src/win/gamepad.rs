use serde_json::json;
use std::thread;
use std::time::Duration;
use windows::Foundation::EventHandler;
use windows::Gaming::Input::{Gamepad, RawGameController};
use windows::System::Power::BatteryStatus;
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

#[derive(PartialEq, Clone)]
struct Pad {
    name: String,
    percent: Option<u32>,
    charging: bool,
}

fn read() -> Option<Pad> {
    let pads = Gamepad::Gamepads().ok()?;
    let pad = pads.into_iter().next()?;
    let name = RawGameController::FromGameController(&pad).and_then(|r| r.DisplayName()).map(|n| n.to_string()).unwrap_or_default();
    let report = pad.TryGetBatteryReport().ok();
    let (percent, charging) = match &report {
        Some(r) => {
            let now = r.RemainingCapacityInMilliwattHours().and_then(|v| v.Value()).ok();
            let full = r.FullChargeCapacityInMilliwattHours().and_then(|v| v.Value()).ok();
            let pct = match (now, full) {
                (Some(n), Some(f)) if f > 0 => Some(((n as f64 / f as f64) * 100.0).round().clamp(0.0, 100.0) as u32),
                _ => None,
            };
            (pct, r.Status().map(|s| s == BatteryStatus::Charging).unwrap_or(false))
        }
        None => (None, false),
    };
    Some(Pad { name: if name.is_empty() { "Mando".into() } else { name }, percent, charging })
}

pub fn start() {
    thread::spawn(|| {
        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        let _ = Gamepad::GamepadAdded(&EventHandler::new(|_, _| Ok(())));
        let _ = Gamepad::GamepadRemoved(&EventHandler::new(|_, _| Ok(())));
        let mut last: Option<Option<Pad>> = None;
        let mut warned = 101;
        loop {
            let now = read();
            if last.as_ref() != Some(&now) {
                match &now {
                    Some(p) => {
                        if let Some(pct) = p.percent {
                            if p.charging || pct > warned + 5 {
                                warned = 101;
                            }
                            for level in [20, 10, 5] {
                                if !p.charging && pct <= level && warned > level {
                                    warned = level;
                                    super::system::emit_popup(json!({ "kind": "pad-low", "name": p.name, "percent": pct }));
                                    break;
                                }
                            }
                        }
                        super::system::emit_event("controller", json!({ "connected": true, "name": p.name, "percent": p.percent, "charging": p.charging }));
                    }
                    None => super::system::emit_event("controller", json!({ "connected": false })),
                }
                last = Some(now);
            }
            thread::sleep(Duration::from_secs(10));
        }
    });
}
