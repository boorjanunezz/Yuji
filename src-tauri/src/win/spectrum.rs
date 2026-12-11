use std::f32::consts::PI;
use std::thread;
use std::time::Duration;
use windows::Win32::Media::Audio::{
    eConsole, eRender, IAudioCaptureClient, IAudioClient, IMMDeviceEnumerator, MMDeviceEnumerator, AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK,
};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_MULTITHREADED};

const BANDS: usize = 5;
const CUTS: [f32; 4] = [150.0, 500.0, 1800.0, 5000.0];
const GAIN: [f32; BANDS] = [1.0, 1.6, 2.4, 3.6, 5.0];

struct Stream {
    client: IAudioClient,
    capture: IAudioCaptureClient,
    channels: usize,
    float: bool,
    rate: f32,
}

fn open() -> windows::core::Result<Stream> {
    unsafe {
        let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let client: IAudioClient = en.GetDefaultAudioEndpoint(eRender, eConsole)?.Activate(CLSCTX_ALL, None)?;
        let fmt = client.GetMixFormat()?;
        let f = *fmt;
        let res = client.Initialize(AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK, 1_000_000, 0, fmt, None);
        CoTaskMemFree(Some(fmt as _));
        res?;
        let capture: IAudioCaptureClient = client.GetService()?;
        client.Start()?;
        Ok(Stream { client, capture, channels: f.nChannels.max(1) as usize, float: f.wBitsPerSample == 32, rate: f.nSamplesPerSec as f32 })
    }
}

struct Analyzer {
    alpha: [f32; 4],
    lp: [f32; 4],
    energy: [f32; BANDS],
    n: u32,
    peak: f32,
    smooth: [f32; BANDS],
}

impl Analyzer {
    fn new(rate: f32) -> Self {
        let alpha = CUTS.map(|fc| 1.0 - (-2.0 * PI * fc / rate).exp());
        Self { alpha, lp: [0.0; 4], energy: [0.0; BANDS], n: 0, peak: 0.02, smooth: [0.0; BANDS] }
    }

    fn push(&mut self, x: f32) {
        for i in 0..4 {
            self.lp[i] += self.alpha[i] * (x - self.lp[i]);
        }
        let b = [self.lp[0], self.lp[1] - self.lp[0], self.lp[2] - self.lp[1], self.lp[3] - self.lp[2], x - self.lp[3]];
        for i in 0..BANDS {
            self.energy[i] += b[i] * b[i];
        }
        self.n += 1;
    }

    fn frame(&mut self) -> [f32; BANDS] {
        let n = self.n.max(1) as f32;
        let raw: [f32; BANDS] = std::array::from_fn(|i| (self.energy[i] / n).sqrt() * GAIN[i]);
        let max = raw.iter().cloned().fold(0.0, f32::max);
        self.peak = (self.peak * 0.995).max(max).max(0.02);
        for i in 0..BANDS {
            let v = (raw[i] / self.peak).min(1.0);
            self.smooth[i] = if v > self.smooth[i] { v * 0.7 + self.smooth[i] * 0.3 } else { self.smooth[i] * 0.75 + v * 0.25 };
        }
        self.energy = [0.0; BANDS];
        self.n = 0;
        self.smooth
    }
}

fn run(s: &Stream) -> windows::core::Result<()> {
    let mut a = Analyzer::new(s.rate);
    let mut silent = 0u32;
    loop {
        thread::sleep(Duration::from_millis(33));
        unsafe {
            let active = super::media::playing() && !super::hit::HIDDEN.load(std::sync::atomic::Ordering::Relaxed);
            let mut got = false;
            while s.capture.GetNextPacketSize()? > 0 {
                let mut data = std::ptr::null_mut();
                let mut frames = 0u32;
                let mut flags = 0u32;
                s.capture.GetBuffer(&mut data, &mut frames, &mut flags, None, None)?;
                let ch = s.channels;
                for f in 0..if active { frames as usize } else { 0 } {
                    let mut m = 0.0;
                    for c in 0..ch {
                        let i = f * ch + c;
                        m += if s.float { *(data as *const f32).add(i) } else { *(data as *const i16).add(i) as f32 / 32768.0 };
                    }
                    a.push(m / ch as f32);
                }
                s.capture.ReleaseBuffer(frames)?;
                got = active && frames > 0;
            }
            if got {
                silent = 0;
                super::system::emit_event("spectrum", serde_json::json!(a.frame()));
            } else if silent < 3 {
                silent += 1;
                a.smooth = [0.0; BANDS];
                super::system::emit_event("spectrum", serde_json::json!([0.0f32; BANDS].to_vec()));
            }
        }
    }
}

pub fn start() {
    thread::spawn(|| {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        }
        loop {
            if let Ok(s) = open() {
                let _ = run(&s);
                unsafe {
                    let _ = s.client.Stop();
                }
            }
            thread::sleep(Duration::from_secs(3));
        }
    });
}
