pub mod appvol;
pub mod bluetooth;
pub mod clip;
pub mod games;
pub mod gamepad;
pub mod hit;
pub mod media;
pub mod spectrum;
#[cfg(feature = "notifications")]
pub mod notifications;
pub mod system;

pub fn now_ms() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

pub fn http_get(url: &str) -> windows::core::Result<String> {
    use windows::core::HSTRING;
    unsafe {
        let _ = windows::Win32::System::WinRT::RoInitialize(windows::Win32::System::WinRT::RO_INIT_MULTITHREADED);
    }
    let client = windows::Web::Http::HttpClient::new()?;
    client.DefaultRequestHeaders()?.UserAgent()?.TryParseAdd(&HSTRING::from("Isla/0.1 (personal notch app)"))?;
    let uri = windows::Foundation::Uri::CreateUri(&HSTRING::from(url))?;
    Ok(client.GetStringAsync(&uri)?.get()?.to_string())
}
