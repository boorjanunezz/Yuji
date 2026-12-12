use serde_json::json;
use std::thread;
use std::time::Duration;
use std::time::Instant;
use windows::core::{Interface, HSTRING};
use windows::Devices::Enumeration::{DeviceInformation, DeviceInformationKind};
use windows::Foundation::{EventHandler, IPropertyValue};
use windows_collections::IIterable;
use windows::Gaming::Input::{Gamepad, RawGameController};
use windows::System::Power::BatteryStatus;
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

#[derive(PartialEq, Clone)]
struct Pad {
    name: String,
    percent: Option<u32>,
    charging: bool,
}

const BATTERY: &str = "{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2";

fn bt_battery() -> Option<u32> {
    let props: IIterable<HSTRING> = vec![HSTRING::from(BATTERY)].into();
    let list = DeviceInformation::FindAllAsyncWithKindAqsFilterAndAdditionalProperties(&HSTRING::new(), &props, DeviceInformationKind::Device).ok()?.get().ok()?;
    for d in list {
        let name = d.Name().map(|n| n.to_string().to_lowercase()).unwrap_or_default();
        if !(name.contains("xbox") || name.contains("controller") || name.contains("gamepad") || name.contains("mando")) {
            continue;
        }
        let Ok(v) = d.Properties().and_then(|p| p.Lookup(&HSTRING::from(BATTERY))) else { continue };
        if let Ok(pv) = v.cast::<IPropertyValue>() {
            if let Ok(b) = pv.GetUInt8() {
                return Some(b.min(100) as u32);
            }
        }
    }
    None
}

fn read(bt: Option<u32>) -> Option<Pad> {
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
    Some(Pad { name: if name.is_empty() { "Mando".into() } else { name }, percent: percent.or(bt), charging })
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
        let mut bt = None;
        let mut bt_at: Option<Instant> = None;
        loop {
            let has = Gamepad::Gamepads().map(|p| p.Size().unwrap_or(0) > 0).unwrap_or(false);
            if !has {
                bt = None;
                bt_at = None;
            } else if bt_at.is_none_or(|t| t.elapsed() > Duration::from_secs(30)) {
                bt = bt_battery();
                bt_at = Some(Instant::now());
            }
            let now = read(bt);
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
            thread::sleep(Duration::from_secs(3));
        }
    });
}
