use rusqlite::{Connection, OpenFlags};
use serde_json::json;
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

pub static ENABLED: AtomicBool = AtomicBool::new(true);

fn unescape(s: &str) -> String {
    s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&#39;", "'").replace("&amp;", "&")
}

fn texts(xml: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut rest = xml;
    while let Some(i) = rest.find("<text") {
        rest = &rest[i + 5..];
        let Some(open_end) = rest.find('>') else { break };
        let attrs = &rest[..open_end];
        if attrs.ends_with('/') {
            rest = &rest[open_end + 1..];
            continue;
        }
        let body = &rest[open_end + 1..];
        let Some(close) = body.find("</text>") else { break };
        if !attrs.contains("placement=\"attribution\"") {
            let t = unescape(body[..close].trim());
            if !t.is_empty() {
                out.push(t);
            }
        }
        rest = &body[close..];
    }
    out
}

fn app_name(primary: &str) -> String {
    let base = primary.split('!').next().unwrap_or(primary);
    let base = base.rsplit(['\\', '/']).next().unwrap_or(base);
    let base = base.trim_end_matches(".exe").trim_end_matches(".EXE");
    let base = base.split('_').next().unwrap_or(base);
    let name = base.rsplit('.').find(|p| !p.is_empty() && !p.chars().all(|c| c.is_ascii_digit())).unwrap_or(base);
    match name.to_lowercase().as_str() {
        "msedge" => "Edge".into(),
        "chrome" => "Chrome".into(),
        "outlook" => "Outlook".into(),
        "whatsappdesktop" => "WhatsApp".into(),
        _ => name.to_string(),
    }
}

fn open() -> Option<Connection> {
    let path = std::env::var("LOCALAPPDATA").ok()? + r"\Microsoft\Windows\Notifications\wpndatabase.db";
    Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX).ok()
}

fn poll(con: &Connection, last: &mut i64, app: &AppHandle) -> rusqlite::Result<()> {
    if *last < 0 {
        *last = con.query_row("SELECT IFNULL(MAX(Id), 0) FROM Notification", [], |r| r.get(0))?;
        return Ok(());
    }
    let mut stmt = con.prepare_cached(
        "SELECT n.Id, n.Payload, IFNULL(h.PrimaryId, '') FROM Notification n LEFT JOIN NotificationHandler h ON h.RecordId = n.HandlerId WHERE n.Id > ?1 AND n.Type = 'toast' ORDER BY n.Id",
    )?;
    let rows = stmt.query_map([*last], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, Vec<u8>>(1)?, r.get::<_, String>(2)?)))?;
    for row in rows.flatten() {
        let (id, payload, primary) = row;
        *last = (*last).max(id);
        let t = texts(&String::from_utf8_lossy(&payload));
        if t.is_empty() {
            continue;
        }
        let _ = app.emit("notification", json!({ "app": app_name(&primary), "title": t[0], "body": t[1..].join(" · ") }));
    }
    Ok(())
}

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        let mut con: Option<Connection> = None;
        let mut last = -1i64;
        loop {
            thread::sleep(Duration::from_millis(1500));
            if !ENABLED.load(SeqCst) {
                last = -1;
                continue;
            }
            if con.is_none() {
                con = open();
            }
            let Some(c) = &con else {
                thread::sleep(Duration::from_secs(20));
                continue;
            };
            if poll(c, &mut last, &app).is_err() {
                con = None;
            }
        }
    });
}
