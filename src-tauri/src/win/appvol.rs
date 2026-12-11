use windows::core::Interface;
use windows::Win32::Media::Audio::{
    eMultimedia, eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

fn key(app: &str) -> String {
    let id = app.to_lowercase();
    let k = id.rsplit('!').next().unwrap_or(&id);
    k.trim_end_matches(".exe").to_string()
}

fn matches(k: &str, exe: &str) -> bool {
    !k.is_empty() && exe.len() >= 3 && (exe == k || exe.contains(k) || k.contains(exe))
}

fn sessions(app: &str) -> Vec<ISimpleAudioVolume> {
    let k = key(app);
    let mut out = Vec::new();
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let Ok(en) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) else { return out };
        let Ok(dev) = en.GetDefaultAudioEndpoint(eRender, eMultimedia) else { return out };
        let Ok(mgr) = dev.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else { return out };
        let Ok(list) = mgr.GetSessionEnumerator() else { return out };
        for i in 0..list.GetCount().unwrap_or(0) {
            let Ok(s) = list.GetSession(i) else { continue };
            let Ok(s2) = s.cast::<IAudioSessionControl2>() else { continue };
            let pid = s2.GetProcessId().unwrap_or(0);
            if pid == 0 {
                continue;
            }
            if super::games::exe_of(pid).is_some_and(|e| matches(&k, &e)) {
                if let Ok(v) = s.cast::<ISimpleAudioVolume>() {
                    out.push(v);
                }
            }
        }
    }
    out
}

pub fn get(app: &str) -> Option<(f32, bool)> {
    let s = sessions(app);
    let v = s.first()?;
    unsafe { Some((v.GetMasterVolume().ok()?, v.GetMute().map(|b| b.as_bool()).unwrap_or(false))) }
}

pub fn set(app: &str, value: f32, muted: Option<bool>) -> bool {
    let s = sessions(app);
    for v in &s {
        unsafe {
            let _ = v.SetMasterVolume(value.clamp(0.0, 1.0), std::ptr::null());
            if let Some(m) = muted {
                let _ = v.SetMute(m, std::ptr::null());
            }
        }
    }
    !s.is_empty()
}
