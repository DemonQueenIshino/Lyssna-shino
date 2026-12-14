import { DJ_ID, DJ_PLAYLIST } from "../library-order";
import blazingLyrics from "./blazing-lyrics.json";
import goLyrics from "./go-lyrics.json";
import neverLyrics from "./never-lyrics.json";
import type {
  Artist,
  ArtistAbout,
  Lyrics,
  Playlist,
  Profile,
  Track,
} from "../types";

const files = import.meta.glob("./assets/*.{m4a,mp4}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
// The interface only shows https covers or inline JPEGs.
const pictures = import.meta.glob("./assets/*.jpg", {
  eager: true,
  query: "?inline",
  import: "default",
}) as Record<string, string>;

export const demoAsset = (name: string) =>
  files[`./assets/${name}`] ?? pictures[`./assets/${name}`];

const cover = (name: string) => [{ url: demoAsset(name), width: 64 }];
const KID_LAROI = "2tIP7SsRs7vjIcLrU85W8J";
const JUICE_WRLD = "4MCBfE4596Uoi2O4DtmEMz";
const NEURO = "7qFU02MvlE8O38L6ykvG3e";
const EVIL = "3SixZhoZPawYUPyqZSdyrh";
const HOYO_MIX = "2YvlK6lKiKVjXxsjvNbnqg";
const CHRISSY = "2zmjYl582zO64LcLQtOEuv";
const SYNCED = "spotify:playlist:demosyncedsongs000000";

const playlist = (id: string, name: string, image: string): Playlist => ({
  id,
  name,
  images: cover(image),
  owner: { id: "demo", display_name: "Arashii" },
  collaborative: false,
});

const artist = (id: string, name: string) => ({
  id,
  uri: `spotify:artist:${id}`,
  name,
});

const albumArt = (hash: string) =>
  (
    [
      ["ab67616d0000b273", 640],
      ["ab67616d00001e02", 300],
      ["ab67616d00004851", 64],
    ] as const
  ).map(([size, width]) => ({
    url: `https://i.scdn.co/image/${size}${hash}`,
    width,
  }));

const contributor = (
  user_id: string,
  username: string,
  avatar_url: string,
) => ({
  user_id,
  username,
  avatar_url,
  share: 100,
  text_share: 100,
  timing_share: 100,
  original: true,
});

export interface DemoSong {
  key: string;
  track: Track;
  /** Where the clip sits in the song. */
  audio: { file: string; from_ms: number; to_ms: number };
  motion_cover?: string;
  canvas?: string;
  about: Record<string, ArtistAbout>;
  lyrics: Partial<Lyrics>;
  lines: unknown;
}

export const SONGS: DemoSong[] = [
  {
    key: "go",
    track: {
      id: "4lH5L59hPQGr05aJyb2Q2E",
      uri: "spotify:track:4lH5L59hPQGr05aJyb2Q2E",
      name: "GO (feat. Juice WRLD)",
      explicit: true,
      artists: [
        artist(KID_LAROI, "The Kid LAROI"),
        artist(JUICE_WRLD, "Juice WRLD"),
      ],
      album: {
        name: "F*CK LOVE 3+: OVER YOU",
        release_date: "2021-07-27",
        images: albumArt("b4d59e6fa7e5e7cbc57ac33a"),
      },
      duration_ms: 181_688,
      is_local: false,
    },
    audio: { file: "go-clip.m4a", from_ms: 141_517, to_ms: 169_378 },
    motion_cover:
      "https://mvod.itunes.apple.com/itunes-assets/HLSVideo116/v4/59/37/8a/59378a47-d9fe-a39f-b206-ee03df4a9211/P635442230_Anull_video_gr240_sdr_768x768-.mp4",
    // Served with the demo so it is buffered before the demo appears.
    canvas: demoAsset("go-canvas.mp4"),
    about: {
      [KID_LAROI]: {
        about_loaded: true,
        gallery_image:
          "https://i.scdn.co/image/ab6761670000ecd4f6ef7254df5b60b41523be64",
        image:
          "https://i.scdn.co/image/ab6761610000e5eb1cea74b0fa7d098d5e80cd87",
        monthly_listeners: 37_478_338,
        verified: true,
      },
      [JUICE_WRLD]: {
        about_loaded: true,
        gallery_image:
          "https://i.scdn.co/image/ab6772690000c46ca743ee78dc221060416dd7fa",
        image:
          "https://i.scdn.co/image/ab6761610000e5eb23a60030944f7853c21565ef",
        monthly_listeners: 29_760_560,
        verified: true,
      },
    },
    lyrics: {
      song_id: "01a1f306-f3b9-77ea-908d-36d8dc4179bb",
      credits: [
        contributor(
          "01a1edc4-60e5-7ba1-95c7-561b44aededc",
          "Arashii",
          "https://cdn.discordapp.com/avatars/622852916092469278/a_392101793a996172ff826e7dd3556cbb.gif?size=256",
        ),
      ],
    },
    lines: goLyrics,
  },
  {
    key: "never",
    track: {
      id: "1wOiCUGAi2W2CMNYjleoKl",
      uri: "spotify:track:1wOiCUGAi2W2CMNYjleoKl",
      name: "NEVER",
      explicit: false,
      artists: [artist(NEURO, "Neuro-sama"), artist(EVIL, "Evil Neuro")],
      album: {
        name: "NEVER",
        release_date: "2025-09-01",
        images: albumArt("0a2c96d0da552d380e93b771"),
      },
      duration_ms: 230_000,
      is_local: false,
    },
    audio: { file: "never-clip.m4a", from_ms: 170_433, to_ms: 191_933 },
    canvas: demoAsset("never-canvas.mp4"),
    about: {
      [NEURO]: {
        about_loaded: true,
        image:
          "https://i.scdn.co/image/ab6761610000e5eb97ae5ab143a169c235427534",
        biography: "Neuro is the sister of Evil Neuro .",
        monthly_listeners: 71_456,
        verified: true,
      },
      [EVIL]: {
        about_loaded: true,
        image:
          "https://i.scdn.co/image/ab6761610000e5ebd3f53a9337b280e1381f1ded",
        monthly_listeners: 45_018,
        verified: false,
      },
    },
    lyrics: {
      song_id: "01a1f2ae-ae03-795b-8a95-ad1306408470",
      credits: [
        contributor(
          "01a1f1aa-7f99-7e2b-a0f4-4dafbf6a43ca",
          "iPixelGalaxy",
          "https://api.lyssna.org/v1/images/01a1f1ab-f739-70fb-a5bf-e03d59d99741.jpg",
        ),
      ],
    },
    lines: neverLyrics,
  },
  {
    key: "blazing-heart",
    track: {
      id: "27IbWBle43yep3iX0Tslx2",
      uri: "spotify:track:27IbWBle43yep3iX0Tslx2",
      name: "Blazing Heart - English Version",
      explicit: false,
      artists: [
        artist(HOYO_MIX, "HOYO-MiX"),
        artist(CHRISSY, "Chrissy Costanza"),
      ],
      album: {
        name: "Genshin Impact - Blazing Heart (Mavuika's Character Trailer Song)",
        release_date: "2025-01-01",
        images: albumArt("ca06ad5fb2f892ad2b8f1444"),
      },
      duration_ms: 177_976,
      is_local: false,
    },
    audio: { file: "blazing-clip.m4a", from_ms: 61_850, to_ms: 83_350 },
    about: {
      [HOYO_MIX]: {
        about_loaded: true,
        image:
          "https://i.scdn.co/image/ab6761610000e5eb9e83221b244b3ec23d8faa58",
        monthly_listeners: 2_550_889,
        verified: false,
      },
    },
    lyrics: {
      song_id: "01a205f8-7f4e-7dbc-b9e5-3826efbb8a60",
      credits: [
        contributor(
          "01a1f247-cc2c-71f2-8c07-0a4bd60c67f9",
          "Arimodu",
          "https://cdn.discordapp.com/avatars/262189647340240898/327947351fc418d60827311e625ab921.png?size=256",
        ),
      ],
    },
    lines: blazingLyrics,
  },
];

// The website picks the song and names it in the frame's title; opened on
// its own, the demo picks one.
const asked = new URLSearchParams(location.search).get("song");
const askedIndex = SONGS.findIndex((candidate) => candidate.key === asked);
export const initialSongIndex =
  askedIndex >= 0 ? askedIndex : Math.floor(Math.random() * SONGS.length);

export function songArtists(song: DemoSong): Artist[] {
  return song.track.artists.map((entry) => {
    const about = entry.id ? song.about[entry.id] : undefined;
    if (!about) return entry;
    return {
      ...entry,
      about_loaded: about.about_loaded,
      gallery_image: about.gallery_image ?? undefined,
      header_image: about.header_image ?? undefined,
      monthly_listeners: about.monthly_listeners ?? undefined,
      verified: about.verified ?? undefined,
      biography: about.biography ?? undefined,
      ...(about.image ? { images: [{ url: about.image }] } : {}),
    };
  });
}

export function songLyrics(song: DemoSong): Lyrics {
  return {
    ...(song.lines as Partial<Lyrics>),
    source: "lyssna",
    ...song.lyrics,
  } as Lyrics;
}

export function songCredits(song: DemoSong) {
  return {
    name: song.track.name,
    groups: [
      {
        name: "Artist",
        credits: song.track.artists.map((entry) => ({
          name: entry.name,
          roles: ["Main Artist"],
          uri: entry.uri,
        })),
      },
    ],
    sources: [],
  };
}

export const DEMO = {
  context: { uri: SYNCED, route: `playlist:${SYNCED.slice(17)}` },
  profile: {
    id: "demo",
    display_name: "Arashii",
    images: [{ url: demoAsset("avatar.jpg") }],
  } as Profile,
  liked_count: 0,
  // The library as the video shows it, newest first: playlists, with two
  // artists among them.
  ...library(),
};

function library() {
  const order = [
    "c02",
    "c03",
    "c04",
    "dj",
    "c06",
    "c07",
    "c08",
    "c09",
    "c10",
    "c11",
    "c12",
    "c13",
    "c14",
    "c15",
  ];
  const artists = new Set(["c09", "c14"]);
  const recency: Record<string, number> = {};
  const playlists: Playlist[] = [];
  const libraryArtists: Artist[] = [];
  order.forEach((name, index) => {
    const at = Date.UTC(2026, 11, 1) - index * 3_600_000;
    if (artists.has(name)) {
      const id = `demoartist${name}`.padEnd(22, "0");
      libraryArtists.push({
        id,
        uri: `spotify:artist:${id}`,
        name: "Artist",
        images: cover(`${name}.jpg`),
      });
      recency[`spotify:artist:${id}`] = at;
      return;
    }
    if (name === "dj") {
      playlists.push({ ...DJ_PLAYLIST, added_at: at });
      recency[`spotify:playlist:${DJ_ID}`] = at;
      return;
    }
    const id =
      index === 0 ? SYNCED.slice(17) : `demoplaylist${name}`.padEnd(22, "0");
    playlists.push({
      ...playlist(
        id,
        index === 0 ? "Songs I've Synced" : "Playlist",
        `${name}.jpg`,
      ),
      added_at: at,
    });
    recency[`spotify:playlist:${id}`] = at;
  });
  return {
    playlists,
    library_items: { albums: [], artists: libraryArtists, recency },
  };
}
