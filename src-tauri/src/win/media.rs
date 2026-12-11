use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::Serialize;
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::{Mutex, OnceLock};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSessionManager as Manager, GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
};
use windows::Storage::Streams::{DataReader, IRandomAccessStreamReference};
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

const EPOCH_TICKS: i64 = 116_444_736_000_000_000;

#[derive(Clone, Serialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    has: bool,
    title: String,
    artist: String,
    album: String,
    playing: bool,
    position_ms: i64,
    duration_ms: i64,
    updated_at: i64,
    art: Option<String>,
    shuffle: Option<bool>,
    repeat: Option<i32>,
    app: String,
}

pub enum Cmd {
    Toggle,
    Next,
    Prev,
    Seek(i64),
    Shuffle(bool),
    Repeat(i32),
}

static STATE: Mutex<Option<MediaState>> = Mutex::new(None);

pub fn playing() -> bool {
    STATE.lock().unwrap().as_ref().is_some_and(|s| s.has && s.playing)
}
static TX: OnceLock<Sender<Cmd>> = OnceLock::new();

pub fn current() -> MediaState {
    STATE.lock().unwrap().clone().unwrap_or_default()
}

pub fn send(cmd: Cmd) {
    if let Some(tx) = TX.get() {
        let _ = tx.send(cmd);
    }
}

#[derive(Default)]
struct Cache {
    art_key: String,
    art: Option<String>,
    art_tries: u8,
    stamp_key: (i64, i64),
    stamp: i64,
}

fn thumbnail(r: &IRandomAccessStreamReference) -> windows::core::Result<String> {
    let stream = r.OpenReadAsync()?.get()?;
    let size = stream.Size()? as u32;
    let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0)?)?;
    reader.LoadAsync(size)?.get()?;
    let mut buf = vec![0u8; size as usize];
    reader.ReadBytes(&mut buf)?;
    let mime = if buf.starts_with(&[0x89, b'P']) { "image/png" } else { "image/jpeg" };
    Ok(format!("data:{mime};base64,{}", B64.encode(&buf)))
}

fn read(mgr: &Manager, c: &mut Cache) -> windows::core::Result<MediaState> {
    let s = mgr.GetCurrentSession()?;
    let props = s.TryGetMediaPropertiesAsync()?.get()?;
    let title = props.Title()?.to_string();
    let artist = props.Artist()?.to_string();
    let album = props.AlbumTitle()?.to_string();
    let info = s.GetPlaybackInfo()?;
    let playing = info.PlaybackStatus()? == Status::Playing;
    let shuffle = info.IsShuffleActive().and_then(|r| r.Value()).ok();
    let repeat = info.AutoRepeatMode().and_then(|r| r.Value()).ok().map(|m| m.0);
    let tl = s.GetTimelineProperties()?;
    let start = tl.StartTime()?.Duration / 10_000;
    let pos = tl.Position()?.Duration / 10_000;
    let end = tl.EndTime()?.Duration / 10_000;
    let updated = tl.LastUpdatedTime()?.UniversalTime;

    if (pos, updated) != c.stamp_key {
        c.stamp_key = (pos, updated);
        c.stamp = if updated > EPOCH_TICKS { (updated - EPOCH_TICKS) / 10_000 } else { super::now_ms() };
    }

    let key = format!("{artist}\n{title}");
    if key != c.art_key {
        c.art_key = key;
        c.art = None;
        c.art_tries = 0;
    }
    if c.art.is_none() && c.art_tries < 6 {
        c.art_tries += 1;
        c.art = props.Thumbnail().ok().and_then(|t| thumbnail(&t).ok());
    }

    Ok(MediaState {
        has: !title.is_empty(),
        title,
        artist,
        album,
        playing,
        position_ms: pos - start,
        duration_ms: (end - start).max(0),
        updated_at: c.stamp,
        art: c.art.clone(),
        shuffle,
        repeat,
        app: s.SourceAppUserModelId().map(|a| a.to_string()).unwrap_or_default(),
    })
}

fn run(mgr: &Manager, cmd: Cmd) {
    let Ok(s) = mgr.GetCurrentSession() else { return };
    let _ = match cmd {
        Cmd::Toggle => s.TryTogglePlayPauseAsync().and_then(|o| o.get()),
        Cmd::Next => s.TrySkipNextAsync().and_then(|o| o.get()),
        Cmd::Prev => s.TrySkipPreviousAsync().and_then(|o| o.get()),
        Cmd::Seek(ms) => s.TryChangePlaybackPositionAsync(ms * 10_000).and_then(|o| o.get()),
        Cmd::Shuffle(on) => s.TryChangeShuffleActiveAsync(on).and_then(|o| o.get()),
        Cmd::Repeat(m) => s.TryChangeAutoRepeatModeAsync(windows::Media::MediaPlaybackAutoRepeatMode(m)).and_then(|o| o.get()),
    };
}

pub fn start(app: AppHandle) {
    let (tx, rx) = channel();
    let _ = TX.set(tx);
    thread::spawn(move || {
        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        let mgr = loop {
            match Manager::RequestAsync().and_then(|op| op.get()) {
                Ok(m) => break m,
                Err(_) => thread::sleep(Duration::from_secs(5)),
            }
        };
        let mut cache = Cache::default();
        let mut last: Option<MediaState> = None;
        loop {
            match rx.recv_timeout(Duration::from_millis(400)) {
                Ok(cmd) => {
                    run(&mgr, cmd);
                    thread::sleep(Duration::from_millis(120));
                }
                Err(RecvTimeoutError::Disconnected) => break,
                Err(RecvTimeoutError::Timeout) => {}
            }
            let state = read(&mgr, &mut cache).unwrap_or_default();
            if last.as_ref() != Some(&state) {
                *STATE.lock().unwrap() = Some(state.clone());
                let _ = app.emit("media", &state);
                last = Some(state);
            }
        }
    });
}
