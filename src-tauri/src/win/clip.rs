use serde_json::json;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use windows::core::w;
use windows::Graphics::Imaging::{BitmapAlphaMode, BitmapPixelFormat, SoftwareBitmap};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::DataWriter;
use windows::Win32::System::DataExchange::{GetClipboardSequenceNumber, IsClipboardFormatAvailable, RegisterClipboardFormatW};
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

fn private_content() -> bool {
    unsafe {
        let exclude = RegisterClipboardFormatW(w!("ExcludeClipboardContentFromMonitorProcessing"));
        let no_history = RegisterClipboardFormatW(w!("CanIncludeInClipboardHistory"));
        IsClipboardFormatAvailable(exclude).is_ok() || IsClipboardFormatAvailable(no_history).is_ok()
    }
}

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        let mut seq = unsafe { GetClipboardSequenceNumber() };
        loop {
            thread::sleep(Duration::from_millis(350));
            let now = unsafe { GetClipboardSequenceNumber() };
            if now == seq {
                continue;
            }
            seq = now;
            thread::sleep(Duration::from_millis(60));
            if private_content() {
                continue;
            }
            if let Ok(text) = arboard::Clipboard::new().and_then(|mut c| c.get_text()) {
                if !text.trim().is_empty() && text.len() <= 100_000 {
                    let _ = app.emit("clipboard", json!({ "text": text }));
                }
            }
        }
    });
}

pub fn set_text(text: String) -> Result<(), String> {
    arboard::Clipboard::new().and_then(|mut c| c.set_text(text)).map_err(|e| e.to_string())
}

fn recognize(width: u32, height: u32, rgba: &[u8]) -> windows::core::Result<String> {
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
    }
    let mut bgra = rgba.to_vec();
    for px in bgra.chunks_exact_mut(4) {
        px.swap(0, 2);
    }
    let writer = DataWriter::new()?;
    writer.WriteBytes(&bgra)?;
    let bitmap = SoftwareBitmap::CreateCopyWithAlphaFromBuffer(&writer.DetachBuffer()?, BitmapPixelFormat::Bgra8, width as i32, height as i32, BitmapAlphaMode::Premultiplied)?;
    let result = OcrEngine::TryCreateFromUserProfileLanguages()?.RecognizeAsync(&bitmap)?.get()?;
    let mut lines = Vec::new();
    for line in result.Lines()? {
        lines.push(line.Text()?.to_string());
    }
    Ok(lines.join("\n"))
}

pub fn ocr_snip() -> Result<Option<String>, String> {
    let before = unsafe { GetClipboardSequenceNumber() };
    std::process::Command::new("explorer.exe").arg("ms-screenclip:").spawn().map_err(|e| e.to_string())?;
    let deadline = Instant::now() + Duration::from_secs(40);
    while Instant::now() < deadline {
        thread::sleep(Duration::from_millis(200));
        if unsafe { GetClipboardSequenceNumber() } == before {
            continue;
        }
        let Ok(img) = arboard::Clipboard::new().and_then(|mut c| c.get_image()) else { continue };
        let text = recognize(img.width as u32, img.height as u32, &img.bytes).map_err(|e| e.message().to_string())?;
        if !text.is_empty() {
            set_text(text.clone())?;
        }
        return Ok(Some(text));
    }
    Ok(None)
}
