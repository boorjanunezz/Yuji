use serde_json::json;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use windows::core::{IInspectable, Interface, HSTRING};
use windows::Devices::Enumeration::{DeviceInformation, DeviceInformationKind, DeviceInformationUpdate, DeviceWatcher};
use windows_collections::{IIterable, IMapView};
use windows::Foundation::{IPropertyValue, PropertyType, TypedEventHandler};
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

const CONNECTED: &str = "System.Devices.Aep.IsConnected";
const COD_MAJOR: &str = "System.Devices.Aep.Bluetooth.Cod.Major";
const COD_MINOR: &str = "System.Devices.Aep.Bluetooth.Cod.Minor";
const LE_CATEGORY: &str = "System.Devices.Aep.Bluetooth.Le.Appearance.Category";
const AQS: &str = "(System.Devices.Aep.ProtocolId:=\"{e0cbf06c-cd8b-4647-bb8a-263b43f0f974}\" OR System.Devices.Aep.ProtocolId:=\"{bb7bb05e-5972-42b5-94fc-76eaa7084d49}\") AND System.Devices.Aep.IsPaired:=System.StructuredQueryType.Boolean#True";

struct Device {
    name: String,
    kind: &'static str,
    connected: bool,
}

static DEVICES: Mutex<Option<HashMap<String, Device>>> = Mutex::new(None);
static READY: AtomicBool = AtomicBool::new(false);

fn value(props: &IMapView<HSTRING, IInspectable>, key: &str) -> Option<IPropertyValue> {
    props.Lookup(&HSTRING::from(key)).ok()?.cast::<IPropertyValue>().ok()
}

fn bool_prop(props: &IMapView<HSTRING, IInspectable>, key: &str) -> Option<bool> {
    value(props, key)?.GetBoolean().ok()
}

fn num_prop(props: &IMapView<HSTRING, IInspectable>, key: &str) -> Option<u32> {
    let v = value(props, key)?;
    match v.Type().ok()? {
        PropertyType::UInt8 => v.GetUInt8().ok().map(u32::from),
        PropertyType::UInt16 => v.GetUInt16().ok().map(u32::from),
        PropertyType::UInt32 => v.GetUInt32().ok(),
        PropertyType::Int32 => v.GetInt32().ok().map(|x| x as u32),
        _ => None,
    }
}

fn classify(name: &str, major: Option<u32>, minor: Option<u32>, le: Option<u32>) -> &'static str {
    let n = name.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| n.contains(w));
    if has(&["xbox", "controller", "dualsense", "dualshock", "gamepad", "joy-con", "8bitdo", "mando", "wireless controller"]) {
        return "gamepad";
    }
    if has(&["buds", "airpods", "headphone", "headset", "earbud", "wh-", "wf-", "beats", "jbl", "bose", "soundcore", "auricular", "speaker", "altavoz", "sony"]) {
        return "headphones";
    }
    if has(&["keyboard", "teclado", "keys"]) {
        return "keyboard";
    }
    if has(&["mouse", "ratón", "raton", "mx master", "trackpad"]) {
        return "mouse";
    }
    if has(&["iphone", "galaxy", "pixel", "phone", "móvil", "redmi", "xiaomi"]) {
        return "phone";
    }
    match (major, le) {
        (Some(4), _) => "headphones",
        (Some(2), _) => "phone",
        (Some(5), _) => match minor.unwrap_or(0) {
            m if m & 0x10 != 0 && m & 0x20 == 0 => "keyboard",
            m if m & 0x20 != 0 => "mouse",
            _ => "gamepad",
        },
        (_, Some(15)) => "gamepad",
        (_, Some(1)) => "phone",
        _ => "other",
    }
}

fn on_added(info: &DeviceInformation) -> windows::core::Result<()> {
    let props = info.Properties()?;
    let name = info.Name()?.to_string();
    let kind = classify(&name, num_prop(&props, COD_MAJOR), num_prop(&props, COD_MINOR), num_prop(&props, LE_CATEGORY));
    let connected = bool_prop(&props, CONNECTED).unwrap_or(false);
    DEVICES.lock().unwrap().get_or_insert_with(HashMap::new).insert(info.Id()?.to_string(), Device { name, kind, connected });
    Ok(())
}

fn on_updated(update: &DeviceInformationUpdate) -> windows::core::Result<()> {
    let Some(connected) = bool_prop(&update.Properties()?, CONNECTED) else { return Ok(()) };
    let id = update.Id()?.to_string();
    let mut guard = DEVICES.lock().unwrap();
    let Some(dev) = guard.get_or_insert_with(HashMap::new).get_mut(&id) else { return Ok(()) };
    if dev.connected != connected {
        dev.connected = connected;
        if READY.load(SeqCst) && !dev.name.is_empty() {
            super::system::emit_popup(json!({ "kind": "bluetooth", "name": dev.name, "device": dev.kind, "connected": connected }));
        }
    }
    Ok(())
}

fn watcher(props: &[&str]) -> windows::core::Result<DeviceWatcher> {
    let list: Vec<HSTRING> = props.iter().map(|p| HSTRING::from(*p)).collect();
    let iterable: IIterable<HSTRING> = list.into();
    DeviceInformation::CreateWatcherWithKindAqsFilterAndAdditionalProperties(&HSTRING::from(AQS), &iterable, DeviceInformationKind::AssociationEndpoint)
}

fn run() -> windows::core::Result<DeviceWatcher> {
    let w = watcher(&[CONNECTED, COD_MAJOR, COD_MINOR, LE_CATEGORY]).or_else(|_| watcher(&[CONNECTED]))?;
    w.Added(&TypedEventHandler::new(|_, info: windows::core::Ref<DeviceInformation>| {
        if let Some(i) = info.as_ref() {
            let _ = on_added(i);
        }
        Ok(())
    }))?;
    w.Updated(&TypedEventHandler::new(|_, u: windows::core::Ref<DeviceInformationUpdate>| {
        if let Some(u) = u.as_ref() {
            let _ = on_updated(u);
        }
        Ok(())
    }))?;
    w.EnumerationCompleted(&TypedEventHandler::new(|_, _| {
        READY.store(true, SeqCst);
        Ok(())
    }))?;
    w.Start()?;
    Ok(w)
}

pub fn start() {
    thread::spawn(|| {
        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        let _keep = run();
        loop {
            thread::sleep(Duration::from_secs(3600));
        }
    });
}
