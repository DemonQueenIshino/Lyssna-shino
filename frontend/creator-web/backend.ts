// A stand-in for the desktop backend, so the app's own TTML Creator runs on
// lyssna.org. The visitor brings the song file; it is decoded here and its
// waveform, spectrogram, clips and tempo come from the desktop's own Rust,
// built to WebAssembly (crates/creator-web).
import { emptyState } from "../state";
import type { Playback, Profile, Snapshot, Track } from "../types";
import { engine } from "./engine";

type Handler = { event: string; handler: number };

const callbacks = new Map<number, (message: unknown) => void>();
const handlers = new Map<number, Handler>();
let serial = 0;

const SAMPLE_RATE = 44_100;
const NOT_HERE =
  "This needs the Lyssna app. On the website, export the .ttml file instead.";

let track: Track | undefined;
let volume = 70;
let playing = false;
let position = 0;
let positionAt = performance.now();

type Loaded = { id: number; durationMs: number; url: string };
const files = new Map<number, Loaded>();
let latest: Loaded | undefined;
let first: { bytes: ArrayBuffer; loaded: Promise<Loaded> } | undefined;

const music = new Audio();
music.preload = "auto";
music.preservesPitch = true;
let context: AudioContext | undefined;
let clip: AudioBufferSourceNode | undefined;
let clipLevel: GainNode | undefined;
let playEpoch = 0;
let endTimer = 0;

const gain = (percent: number) => (Math.max(0, Math.min(100, percent)) / 100) ** 2;

function emit(payload: unknown) {
  handlers.forEach(
    (entry) =>
      entry.event === "lyssna" &&
      callbacks.get(entry.handler)?.({ event: "lyssna", payload }),
  );
}

const now = () =>
  playing ? position + (performance.now() - positionAt) : position;

function playback(): Playback {
  return {
    item: track ?? null,
    is_playing: playing,
    progress_ms: Math.round(now()),
    shuffle_state: false,
    repeat_state: "off",
    context: null,
    device: {
      id: "web",
      name: "Lyssna",
      is_active: true,
      volume_percent: volume,
      kind: "computer",
    },
  } as Playback;
}

function report(seeked = false) {
  emit({
    type: "playback",
    playback: playback(),
    observed_at: Date.now(),
    changed: false,
  });
  emit({
    type: "native_position",
    seeked,
    uri: track?.uri,
    position_ms: Math.round(now()),
    playing,
    observed_at: Date.now(),
  });
}

async function decode(bytes: ArrayBuffer): Promise<Loaded> {
  const url = URL.createObjectURL(new Blob([bytes.slice(0)]));
  let audio: AudioBuffer;
  try {
    audio = await new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(
      bytes,
    );
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("This browser can't decode that file");
  }
  const left = audio.getChannelData(0);
  const right = audio.numberOfChannels > 1 ? audio.getChannelData(1) : left;
  const stereo = new Float32Array(left.length * 2);
  for (let frame = 0; frame < left.length; frame++) {
    stereo[frame * 2] = left[frame];
    stereo[frame * 2 + 1] = right[frame];
  }
  const { id, durationMs } = await engine<{ id: number; durationMs: number }>(
    "load",
    [stereo],
    [stereo.buffer],
  );
  const loaded = { id, durationMs, url };
  files.set(id, loaded);
  latest = loaded;
  return loaded;
}

const sameBytes = (a: ArrayBuffer, b: ArrayBuffer) => {
  if (a.byteLength !== b.byteLength) return false;
  const [x, y] = [new Uint8Array(a), new Uint8Array(b)];
  for (let at = 0; at < x.length; at += 4093) if (x[at] !== y[at]) return false;
  return true;
};

/** Decodes the visitor's song before the app starts, so the creator opens
 * on it with the right length. */
export async function prepare(file: File) {
  const bytes = await file.arrayBuffer();
  const loaded = decode(bytes.slice(0));
  first = { bytes, loaded };
  const { durationMs } = await loaded;
  const name = file.name.replace(/\.[^.]+$/, "");
  const split = name.match(/^(.+?)\s+-\s+(.+)$/);
  track = {
    uri: `spotify:local:::${encodeURIComponent(name)}:${Math.round(durationMs / 1000)}`,
    name: split ? split[2] : name,
    artists: split ? [{ name: split[1] } as Track["artists"][number]] : [],
    album: { name: "" } as Track["album"],
    duration_ms: Math.round(durationMs),
    is_local: true,
  };
  position = 0;
}

function audioContext() {
  context ??= new AudioContext({ sampleRate: SAMPLE_RATE });
  void context.resume().catch(() => undefined);
  return context;
}

function stop() {
  playEpoch++;
  clearTimeout(endTimer);
  music.pause();
  try {
    clip?.stop();
  } catch {}
  clip = undefined;
}

function fileFor(audioId?: number) {
  const file = audioId === undefined ? latest : files.get(audioId);
  if (!file) throw new Error("Load the song file first");
  return file;
}

async function creatorPlay(args: {
  audioId?: number;
  fromMs: number;
  toMs: number | null;
  speed: number;
  volume: number;
}) {
  stop();
  const epoch = playEpoch;
  const file = fileFor(args.audioId);
  if (music.src !== file.url) {
    music.src = file.url;
    music.load();
  }
  music.volume = gain(args.volume);
  music.playbackRate = Math.max(0.25, args.speed / 100);
  if (music.readyState < HTMLMediaElement.HAVE_METADATA)
    await new Promise((done) =>
      music.addEventListener("loadedmetadata", done, { once: true }),
    );
  if (epoch !== playEpoch) return;
  music.currentTime = args.fromMs / 1000;
  const started = new Promise((done) =>
    music.addEventListener("playing", done, { once: true }),
  );
  await music.play();
  await started;
  if (epoch !== playEpoch) return;
  if (args.toMs !== null)
    endTimer = window.setTimeout(
      () => epoch === playEpoch && music.pause(),
      (args.toMs - args.fromMs) / music.playbackRate,
    );
}

async function playClip(args: { audioId?: number; fromMs: number; toMs: number }) {
  stop();
  const epoch = playEpoch;
  const file = fileFor(args.audioId);
  const samples = new Float32Array(
    await engine<ArrayBuffer>("clip", [file.id, args.fromMs, args.toMs]),
  );
  if (epoch !== playEpoch || samples.length < 2) return;
  const output = audioContext();
  const frames = samples.length / 2;
  const buffer = output.createBuffer(2, frames, SAMPLE_RATE);
  const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  for (let frame = 0; frame < frames; frame++) {
    left[frame] = samples[frame * 2];
    right[frame] = samples[frame * 2 + 1];
  }
  clipLevel ??= output.createGain();
  clipLevel.connect(output.destination);
  clipLevel.gain.value = gain(volume);
  clip = output.createBufferSource();
  clip.buffer = buffer;
  clip.connect(clipLevel);
  clip.start();
}

function player(request: { command: string; positionMs?: number; volume?: number }) {
  switch (request.command) {
    case "play":
      position = now();
      positionAt = performance.now();
      playing = true;
      return report();
    case "pause":
      position = now();
      playing = false;
      return report();
    case "seek":
      position = request.positionMs ?? 0;
      positionAt = performance.now();
      return report(true);
    case "volume":
      volume = Math.max(0, Math.min(100, Math.round(request.volume ?? 0)));
      music.volume = gain(volume);
      if (clipLevel) clipLevel.gain.value = gain(volume);
      return report();
  }
}

function snapshot(): Snapshot {
  return {
    ...(emptyState as unknown as Snapshot),
    booted: true,
    restoring_session: false,
    login_pending: false,
    settings: {
      ...emptyState.settings,
      ttml_creator: true,
      volume_percent: volume,
    },
    profile: { id: "web", display_name: "Lyssna", images: [] } as unknown as Profile,
    native_ready: true,
    local_device_name: "Lyssna",
    lyrics: undefined,
    lyrics_uri: track?.uri,
    playback: playback(),
    observed_at: Date.now(),
  } as Snapshot;
}

async function invoke(command: string, args: any = {}) {
  switch (command) {
    case "plugin:event|listen":
      handlers.set(++serial, { event: args.event, handler: args.handler });
      return serial;
    case "plugin:event|unlisten":
      handlers.delete(args.eventId);
      return;
    case "plugin:window|is_fullscreen":
      return false;
    case "bootstrap":
      return snapshot();
    case "player":
      return player(args.request ?? {});
    case "open_link":
      window.open(args.url, "_blank", "noopener");
      return;
    case "creator_load_audio": {
      const bytes = args as ArrayBuffer;
      const ready = first;
      first = undefined;
      const { id, durationMs } =
        ready && sameBytes(ready.bytes, bytes)
          ? await ready.loaded
          : await decode(bytes);
      return { audioId: id, durationMs };
    }
    case "creator_release_audio": {
      const file = files.get(args.audioId);
      if (!file) return;
      files.delete(args.audioId);
      if (latest === file) latest = undefined;
      URL.revokeObjectURL(file.url);
      return engine("release", [file.id]);
    }
    case "creator_play":
      return creatorPlay(args);
    case "play_clip":
      return playClip(args);
    case "stop_clip":
      return stop();
    case "creator_volume":
      volume = args.volume;
      music.volume = gain(volume);
      if (clipLevel) clipLevel.gain.value = gain(volume);
      return;
    case "hold_crossfade":
    case "creator_prepare":
      return;
    case "track_waveform":
      return engine("peaks", [fileFor(args.audioId).id, args.buckets]);
    case "track_spectrogram":
      return engine("spectrogram", [
        fileFor(args.audioId).id,
        args.fromMs,
        args.toMs,
        args.columns,
        args.rows,
        args.pitchScale === "log",
        args.volumeScale === "log",
      ]);
    case "track_onsets":
      return engine("onsets", [fileFor(args.audioId).id]);
    case "parse_lyric_file":
      return engine("parse", [args.filename, args.contents, args.durationMs]);
    case "import_lyrics":
    case "source_lyrics":
    case "creator_record_soloist":
      throw NOT_HERE;
    case "audio_outputs":
      return ["Speakers"];
    case "whats_new":
    case "saved_lyrics":
    case "offline_songs":
    case "library_items":
      return [];
  }
  if (/^(lyssna_|genius_|local_|ttml_presence)/.test(command)) throw NOT_HERE;
  return null;
}

const host = window as any;
host.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
  unregisterListener: (_: string, id: number) => handlers.delete(id),
};
host.__TAURI_INTERNALS__ = {
  metadata: {
    currentWindow: { label: "main" },
    currentWebview: { label: "main" },
  },
  transformCallback: (callback: (message: unknown) => void) => {
    callbacks.set(++serial, callback);
    return serial;
  },
  unregisterCallback: (id: number) => callbacks.delete(id),
  invoke: (command: string, args: unknown) =>
    invoke(command, args).catch((error) => {
      throw error instanceof Error ? error.message : error;
    }),
  convertFileSrc: (path: string) => path,
};

/** Opens the creator the way the app's menu does. */
export function openCreator() {
  handlers.forEach(
    (entry) =>
      entry.event === "cinema-request" &&
      callbacks.get(entry.handler)?.({
        event: "cinema-request",
        payload: { kind: "create" },
      }),
  );
}
