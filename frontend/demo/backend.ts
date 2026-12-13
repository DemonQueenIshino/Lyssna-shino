// A stand-in for the desktop backend, so the real interface runs in a web
// page as the website's live demo. It plays one song's clip and answers the
// interface the way the desktop app would.
import { emptyState } from "../state";
import type { Lyrics, Playback, Snapshot, Track } from "../types";
import goLyrics from "./go-lyrics.json";
import { DEMO, demoAsset } from "./data";

type Handler = { event: string; handler: number };

const callbacks = new Map<number, (message: unknown) => void>();
const handlers = new Map<number, Handler>();
let serial = 0;

const track: Track = DEMO.track;
const audio = new Audio(demoAsset(DEMO.audio.file));
audio.preload = "auto";
audio.loop = false;
audio.muted = true;
// Same level the website's clip used: the clip is mastered loud, and the
// slider spans a fifth of full volume, so 75% plays at 15%.
const gain = (percent: number) => (percent / 100) * 0.2;
let volume = 75;
audio.volume = gain(volume);
// Browsers start pages silent until the visitor interacts; until then the
// song plays muted and the player shows it muted.
let silenced = true;
let playing = false;
let shuffle = false;
let repeat = "off";
let saved = false;
let position = DEMO.audio.from_ms;

const clamp = (ms: number) =>
  Math.min(DEMO.audio.to_ms - 250, Math.max(DEMO.audio.from_ms, ms));

const now = () =>
  audio.readyState >= 2 && !audio.paused
    ? DEMO.audio.from_ms + audio.currentTime * 1000
    : position;

function emit(payload: unknown) {
  handlers.forEach(
    (entry) =>
      entry.event === "lyssna" &&
      callbacks.get(entry.handler)?.({ event: "lyssna", payload }),
  );
}

function playback(): Playback {
  return {
    item: track,
    is_playing: playing,
    progress_ms: Math.round(now()),
    shuffle_state: shuffle,
    repeat_state: repeat,
    context: DEMO.context.uri,
    device: {
      id: "demo",
      name: "Lyssna",
      is_active: true,
      volume_percent: silenced ? 0 : volume,
      kind: "computer",
    },
  };
}

function report(seeked = false) {
  const observed_at = Date.now();
  emit({ type: "playback", playback: playback(), observed_at, changed: false });
  emit({
    type: "native_position",
    seeked,
    uri: track.uri,
    position_ms: Math.round(now()),
    playing,
    observed_at,
  });
}

function seek(ms: number) {
  position = clamp(ms);
  audio.currentTime = (position - DEMO.audio.from_ms) / 1000;
  report(true);
}

function setPlaying(on: boolean) {
  playing = on;
  if (on) {
    audio.currentTime = (position - DEMO.audio.from_ms) / 1000;
    audio.muted = volume === 0;
    void audio.play().then(
      () => {
        if (silenced && !audio.muted) {
          silenced = false;
          report();
        }
      },
      () => {
        silenced = true;
        audio.muted = true;
        void audio.play().catch(() => undefined);
        report();
      },
    );
  } else {
    position = now();
    audio.pause();
  }
  report();
}

async function unsilence() {
  if (!silenced || !playing || volume === 0) return;
  audio.muted = false;
  try {
    await audio.play();
    // Chrome pauses rather than rejects when unmuting without permission.
    if (audio.paused) throw new Error("blocked");
  } catch {
    audio.muted = true;
    void audio.play().catch(() => undefined);
    return;
  }
  silenced = false;
  report();
}

function setVolume(percent: number) {
  volume = Math.max(0, Math.min(100, percent));
  silenced = false;
  audio.volume = gain(volume);
  audio.muted = volume === 0;
  if (playing && audio.paused) void audio.play().catch(() => undefined);
  report();
}

// The clip is one stretch of the song, played round like the video was.
audio.addEventListener("timeupdate", () => {
  if (now() < DEMO.audio.to_ms - 120) return;
  seek(DEMO.audio.from_ms);
  if (playing) void audio.play().catch(() => undefined);
});
audio.addEventListener("ended", () => {
  seek(DEMO.audio.from_ms);
  if (playing) void audio.play().catch(() => undefined);
});

function player(request: {
  command: string;
  positionMs?: number;
  volume?: number;
  enabled?: boolean;
  repeat?: string;
}) {
  switch (request.command) {
    case "play":
    case "play_context":
    case "play_uris":
    case "play_home":
      return setPlaying(true);
    case "pause":
      return setPlaying(false);
    case "seek":
      return seek(request.positionMs ?? DEMO.audio.from_ms);
    case "volume":
      return setVolume(request.volume ?? 0);
    case "previous":
    case "next":
    case "skip_to":
      return seek(DEMO.audio.from_ms);
    case "shuffle":
      shuffle = !!request.enabled;
      return report();
    case "repeat":
      repeat = request.repeat ?? "off";
      return report();
  }
}

function snapshot(): Snapshot {
  return {
    ...(emptyState as unknown as Snapshot),
    booted: true,
    restoring_session: false,
    login_pending: false,
    route: DEMO.context.route,
    settings: {
      ...emptyState.settings,
      compact_library: true,
      ttml_creator: true,
      // Local Files pinned under Liked Songs, as in the video.
      library_order: {
        [DEMO.profile.id]: { pinned: ["local"], recent: [], items: [] },
      },
    },
    profile: DEMO.profile,
    playlists: DEMO.playlists,
    native_ready: true,
    local_device_name: "Lyssna",
    provider_configured: true,
    provider_builtin: true,
    provider_kind: "spicy",
    can_follow: true,
    canvas_url: DEMO.canvas,
    // Both services signed in, so the top bar shows its service switch.
    connected_providers: [
      { id: "spotify", state: "connected", profile: DEMO.profile },
      { id: "youtube_music", state: "connected", profile: DEMO.profile },
    ],
    preferred_provider: "spotify",
    lyrics: { ...(goLyrics as unknown as Lyrics), ...DEMO.lyrics },
    lyrics_uri: track.uri,
    details: { artists: DEMO.artists, queue: [] },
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
    case "bootstrap":
      setTimeout(() => {
        emit({ type: "canvas", uri: track.uri, url: DEMO.canvas });
        for (const artist of DEMO.artists)
          if (artist.id && DEMO.about[artist.id])
            emit({
              type: "artist_about",
              id: artist.id,
              about: DEMO.about[artist.id],
            });
        emit({ type: "saved_many", items: { [track.uri]: saved } });
        setPlaying(true);
      }, 0);
      return snapshot();
    case "player":
      return player(args.request ?? {});
    case "save_track":
    case "set_saved":
      saved = !saved;
      emit({ type: "saved", uri: track.uri, saved });
      return saved;
    case "saved_status":
      return { [track.uri]: saved };
    case "track_credits":
      return DEMO.credits;
    case "audio_outputs":
      return ["Speakers"];
    case "whats_new":
    case "saved_lyrics":
    case "offline_songs":
      return [];
    case "library_items":
      return DEMO.library_items;
    case "liked_songs_count":
      return DEMO.liked_count;
    case "list_duration":
      return [1, track.duration_ms];
  }
  return null;
}

// The website pauses the demo while it is scrolled away or behind another
// tab, and carries on afterwards unless the visitor paused it.
let heldPlaying = false;
window.addEventListener("message", (event) => {
  if (event.source !== window.parent || event.data?.type !== "lyssna-demo")
    return;
  if (event.data.gesture) void unsilence();
  if (event.data.visible === false && playing) {
    heldPlaying = true;
    setPlaying(false);
  } else if (event.data.visible === true && heldPlaying) {
    heldPlaying = false;
    setPlaying(true);
  }
});

for (const type of ["pointerdown", "keydown"])
  window.addEventListener(type, () => void unsilence(), { capture: true });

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
  invoke,
  convertFileSrc: (path: string) => path,
};
