//! Records the song Spotify Soloist is playing, straight from its own audio
//! session, into an in-memory [`Recording`] placed by song time.
use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use crate::recording::{Recording, SAMPLE_RATE, frame_at};
use crate::soloist_link::State;

const SEEK_SETTLING_MS: f64 = 160.0;
// A pause or seek is reported a little after the audio changed; audio this
// recent waits so the report can still cut it.
const PAUSE_BUFFER_MS: f64 = 400.0;
const ORIGIN_SAMPLES: usize = 5;
const JUMP_MS: f64 = 100.0;

#[derive(Clone, PartialEq)]
struct Report {
    uri: Option<String>,
    playing: bool,
    position_ms: f64,
    measured_at: f64,
    volume: Option<u8>,
}

impl Report {
    fn position_at(&self, unix_ms: f64) -> f64 {
        if self.playing {
            self.position_ms + (unix_ms - self.measured_at)
        } else {
            self.position_ms
        }
    }

    fn continues(&self, previous: &Report) -> bool {
        self.uri == previous.uri
            && self.playing == previous.playing
            && (self.position_ms - previous.position_at(self.measured_at)).abs() <= JUMP_MS
    }
}

static REPORT: Mutex<Option<Report>> = Mutex::new(None);
static TARGET: Mutex<Option<Arc<Recording>>> = Mutex::new(None);
static RUNNING: AtomicBool = AtomicBool::new(false);

pub(crate) fn observe(state: &State) {
    let report = Report {
        uri: state.track.as_ref().map(|track| track.uri.clone()),
        playing: state.playing && state.active,
        position_ms: state.position_ms as f64,
        measured_at: state.measured_at as f64,
        volume: state.volume,
    };
    if let Ok(mut slot) = REPORT.lock() {
        *slot = Some(report);
    }
}

pub(crate) fn record(target: Option<Arc<Recording>>) {
    let wanted = target.is_some();
    if let Ok(mut slot) = TARGET.lock() {
        *slot = target;
    }
    if wanted {
        spawn();
    }
}

pub(crate) fn stop(recording: &Arc<Recording>) {
    if let Ok(mut slot) = TARGET.lock()
        && slot
            .as_ref()
            .is_some_and(|target| Arc::ptr_eq(target, recording))
    {
        *slot = None;
    }
}

fn target() -> Option<Arc<Recording>> {
    TARGET.lock().ok().and_then(|slot| slot.clone())
}

fn report() -> Option<Report> {
    REPORT.lock().ok().and_then(|slot| slot.clone())
}

fn spawn() {
    if RUNNING.swap(true, Ordering::AcqRel) {
        return;
    }
    let _ = std::thread::Builder::new()
        .name("soloist-capture".into())
        .spawn(|| {
            loop {
                while target().is_some() {
                    match crate::soloist::process_id() {
                        Some(pid) => {
                            if let Err(error) = capture(pid, audio_process(pid)) {
                                crate::native::diagnostic(&format!(
                                    "soloist capture stopped: {error}"
                                ));
                                std::thread::sleep(Duration::from_secs(1));
                            }
                        }
                        None => std::thread::sleep(Duration::from_millis(500)),
                    }
                }
                RUNNING.store(false, Ordering::Release);
                // A recording asked for while this thread was winding down
                // found it still running and started nothing.
                if target().is_none() || RUNNING.swap(true, Ordering::AcqRel) {
                    return;
                }
            }
        });
}

/// Soloist plays through a child process of its own; the one Lyssna starts
/// is silent.
fn audio_process(soloist: u32) -> u32 {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW,
        TH32CS_SNAPPROCESS,
    };
    let mut child = None;
    unsafe {
        let Ok(snapshot) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else {
            return soloist;
        };
        let mut entry = PROCESSENTRY32W {
            dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };
        if Process32FirstW(snapshot, &mut entry).is_ok() {
            loop {
                if entry.th32ParentProcessID == soloist && entry.th32ProcessID != soloist {
                    child = Some(entry.th32ProcessID);
                    break;
                }
                if Process32NextW(snapshot, &mut entry).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snapshot);
    }
    child.unwrap_or(soloist)
}

fn capture(pid: u32, audio: u32) -> Result<(), Box<dyn std::error::Error>> {
    use wasapi::{AudioClient, Direction, SampleType, StreamMode, WaveFormat};

    wasapi::initialize_mta().ok()?;
    let format = WaveFormat::new(32, 32, &SampleType::Float, SAMPLE_RATE as usize, 2, None);
    // Soloist's own process only: asking for its whole tree records silence.
    let mut client = AudioClient::new_application_loopback_client(audio, false)?;
    client.initialize_client(
        &format,
        &Direction::Capture,
        &StreamMode::EventsShared {
            autoconvert: true,
            buffer_duration_hns: 200_000,
        },
    )?;
    let event = client.set_get_eventhandle()?;
    let capture = client.get_audiocaptureclient()?;
    client.start_stream()?;
    let mut clock = Clock::new();
    let mut placer = Placer::default();
    let mut bytes = vec![0u8; 8 * SAMPLE_RATE as usize];
    let mut checked = std::time::Instant::now();
    let result = loop {
        let Some(recording) = target() else {
            break Ok(());
        };
        if crate::soloist::process_id() != Some(pid) {
            break Ok(());
        }
        if checked.elapsed() > Duration::from_secs(2) {
            checked = std::time::Instant::now();
            if audio_process(pid) != audio {
                break Ok(());
            }
        }
        if event.wait_for_event(100).is_err() {
            continue;
        }
        loop {
            match capture.get_next_packet_size() {
                Ok(Some(size)) if size > 0 => {}
                Ok(_) => break,
                Err(error) => return Err(error.into()),
            }
            let (frames, info) = capture.read_from_device(&mut bytes)?;
            let frames = frames as usize;
            let mut stereo: Vec<f32> = bytes[..frames * 8]
                .as_chunks::<4>()
                .0
                .iter()
                .map(|sample| f32::from_le_bytes(*sample))
                .collect();
            if info.flags.silent {
                stereo.fill(0.0);
            }
            let at = clock.unix_ms(info.timestamp);
            placer.packet(
                &recording,
                report(),
                Packet {
                    at,
                    stereo,
                    gain: 1.0,
                    frame: 0,
                },
                info.flags.data_discontinuity,
            );
        }
    };
    if let Some(recording) = target() {
        placer.finish(&recording);
    }
    let _ = client.stop_stream();
    result
}

/// Turns the capture timestamps (100 ns performance-counter ticks) into Unix
/// milliseconds, the clock Soloist's position reports use.
struct Clock {
    offset_ms: f64,
    checked: std::time::Instant,
}

impl Clock {
    fn new() -> Self {
        Self {
            offset_ms: Self::offset(),
            checked: std::time::Instant::now(),
        }
    }

    fn offset() -> f64 {
        use windows::Win32::System::Performance::{
            QueryPerformanceCounter, QueryPerformanceFrequency,
        };
        let (mut counter, mut frequency) = (0i64, 0i64);
        unsafe {
            let _ = QueryPerformanceFrequency(&mut frequency);
            let _ = QueryPerformanceCounter(&mut counter);
        }
        let unix = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|elapsed| elapsed.as_secs_f64() * 1000.0)
            .unwrap_or_default();
        let counter_ms = counter as f64 * 1000.0 / frequency.max(1) as f64;
        unix - counter_ms
    }

    fn unix_ms(&mut self, timestamp: u64) -> f64 {
        if self.checked.elapsed() > Duration::from_secs(5) {
            self.offset_ms = Self::offset();
            self.checked = std::time::Instant::now();
        }
        self.offset_ms + timestamp as f64 / 10_000.0
    }
}

struct Packet {
    at: f64,
    stereo: Vec<f32>,
    gain: f32,
    frame: i64,
}

/// Places captured audio at song time. Within one unbroken stretch of
/// playback the song frame minus the captured frame stays constant, so it is
/// measured from the first few packets and then held, which keeps report
/// jitter out of the recording.
#[derive(Default)]
struct Placer {
    last: Option<Report>,
    captured: i64,
    offsets: Vec<i64>,
    origin: Option<i64>,
    settle_until: f64,
    pending: VecDeque<Packet>,
}

impl Placer {
    fn packet(
        &mut self,
        recording: &Recording,
        report: Option<Report>,
        mut packet: Packet,
        discontinuity: bool,
    ) {
        let frames = (packet.stereo.len() / 2) as i64;
        if discontinuity {
            self.cut(recording, packet.at);
        }
        if let Some(report) = &report
            && self.last.as_ref() != Some(report)
        {
            let continues = self
                .last
                .as_ref()
                .is_some_and(|last| report.continues(last));
            if !continues {
                self.cut(recording, report.measured_at);
                self.settle_until = report.measured_at + SEEK_SETTLING_MS;
            }
            self.last = Some(report.clone());
        }
        let Some(report) = report else {
            return;
        };
        let wanted = report.playing
            && report.uri.as_deref() == Some(recording.uri.as_str())
            && report.volume != Some(0)
            && packet.at >= self.settle_until;
        if !wanted {
            self.captured += frames;
            return;
        }
        let song_frame = frame_at(report.position_at(packet.at).max(0.0)) as i64;
        if self.origin.is_none() {
            self.offsets.push(song_frame - self.captured);
            if self.offsets.len() >= ORIGIN_SAMPLES {
                let mut sorted = self.offsets.clone();
                sorted.sort_unstable();
                self.origin = Some(sorted[sorted.len() / 2]);
            }
        }
        packet.frame = self.captured;
        packet.gain = report
            .volume
            .map_or(1.0, |volume| 1.0 / spotify_gain(f32::from(volume) / 100.0));
        self.captured += frames;
        let now = packet.at;
        self.pending.push_back(packet);
        while self
            .pending
            .front()
            .is_some_and(|oldest| oldest.at < now - PAUSE_BUFFER_MS)
        {
            if self.origin.is_none() {
                break;
            }
            if let Some(oldest) = self.pending.pop_front() {
                self.write(recording, oldest);
            }
        }
    }

    /// Keeps audio captured before `at`, drops the rest, and starts a new stretch.
    fn cut(&mut self, recording: &Recording, at: f64) {
        while let Some(packet) = self.pending.pop_front() {
            if packet.at < at && self.origin.is_some() {
                self.write(recording, packet);
            }
        }
        self.offsets.clear();
        self.origin = None;
    }

    fn finish(&mut self, recording: &Recording) {
        self.cut(recording, f64::INFINITY);
    }

    fn write(&self, recording: &Recording, mut packet: Packet) {
        let Some(origin) = self.origin else {
            return;
        };
        if packet.gain != 1.0 {
            for sample in &mut packet.stereo {
                *sample = (*sample * packet.gain).clamp(-1.0, 1.0);
            }
        }
        recording.write(origin + packet.frame, &packet.stereo);
    }
}

/// Spotify's volume curve: linear for the bottom tenth, then 50 dB of
/// logarithmic range. Soloist applies it before Windows sees the audio.
fn spotify_gain(level: f32) -> f32 {
    let level = level.clamp(0.0, 1.0);
    (level / 0.1).min(1.0) * 10f32.powf((level.max(0.1) - 1.0) * 50.0 / 20.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn report(position_ms: f64, measured_at: f64, playing: bool) -> Report {
        Report {
            uri: Some("spotify:track:x".into()),
            playing,
            position_ms,
            measured_at,
            volume: Some(100),
        }
    }

    fn packet(at: f64, value: f32) -> Packet {
        Packet {
            at,
            stereo: vec![value; 882],
            gain: 1.0,
            frame: 0,
        }
    }

    #[test]
    fn steady_playback_lands_at_song_time() {
        let recording = Recording::new("spotify:track:x".into(), 10_000.0);
        let mut placer = Placer::default();
        let playing = report(1000.0, 0.0, true);
        for step in 0..100 {
            let at = 200.0 + step as f64 * 10.0;
            placer.packet(&recording, Some(playing.clone()), packet(at, 0.5), false);
        }
        placer.finish(&recording);
        let covered = recording.covered_ms();
        assert_eq!(covered.len(), 1);
        assert!((covered[0][0] - 1200.0).abs() < 1.0, "{covered:?}");
        assert!((covered[0][1] - 2200.0).abs() < 1.0, "{covered:?}");
    }

    #[test]
    fn audio_after_a_late_pause_report_is_dropped() {
        let recording = Recording::new("spotify:track:x".into(), 10_000.0);
        let mut placer = Placer::default();
        let playing = report(0.0, 0.0, true);
        for step in 0..100 {
            let at = 200.0 + step as f64 * 10.0;
            placer.packet(&recording, Some(playing.clone()), packet(at, 0.5), false);
        }
        let paused = report(1000.0, 1000.0, false);
        placer.packet(&recording, Some(paused), packet(1200.0, 0.0), false);
        placer.finish(&recording);
        let covered = recording.covered_ms();
        assert_eq!(covered.len(), 1);
        assert!((covered[0][1] - 1000.0).abs() < 1.0, "{covered:?}");
    }

    #[test]
    fn quiet_volume_is_brought_back_to_full_scale() {
        assert!((spotify_gain(1.0) - 1.0).abs() < 1e-6);
        assert!(spotify_gain(0.5) < 0.1);
        assert_eq!(spotify_gain(0.0), 0.0);
    }
}
