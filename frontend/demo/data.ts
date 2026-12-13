import { DJ_ID, DJ_PLAYLIST } from "../library-order";
import type {
  Artist,
  ArtistAbout,
  Lyrics,
  Playlist,
  Profile,
  Track,
} from "../types";

const files = import.meta.glob("./assets/*.m4a", {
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
const SYNCED = "spotify:playlist:demosyncedsongs000000";

const playlist = (id: string, name: string, image: string): Playlist => ({
  id,
  name,
  images: cover(image),
  owner: { id: "demo", display_name: "Arashii" },
  collaborative: false,
});

const track: Track = {
  id: "4lH5L59hPQGr05aJyb2Q2E",
  uri: "spotify:track:4lH5L59hPQGr05aJyb2Q2E",
  name: "GO (feat. Juice WRLD)",
  explicit: true,
  artists: [
    {
      id: KID_LAROI,
      uri: `spotify:artist:${KID_LAROI}`,
      name: "The Kid LAROI",
    },
    { id: JUICE_WRLD, uri: `spotify:artist:${JUICE_WRLD}`, name: "Juice WRLD" },
  ],
  album: {
    name: "F*CK LOVE 3+: OVER YOU",
    release_date: "2021-07-27",
    images: [
      {
        url: "https://i.scdn.co/image/ab67616d0000b273b4d59e6fa7e5e7cbc57ac33a",
        width: 640,
      },
      {
        url: "https://i.scdn.co/image/ab67616d00001e02b4d59e6fa7e5e7cbc57ac33a",
        width: 300,
      },
      {
        url: "https://i.scdn.co/image/ab67616d00004851b4d59e6fa7e5e7cbc57ac33a",
        width: 64,
      },
    ],
  },
  duration_ms: 181_688,
  is_local: false,
};

const about: Record<string, ArtistAbout> = {
  [KID_LAROI]: {
    about_loaded: true,
    gallery_image:
      "https://i.scdn.co/image/ab6761670000ecd4f6ef7254df5b60b41523be64",
    image: "https://i.scdn.co/image/ab6761610000e5eb1cea74b0fa7d098d5e80cd87",
    monthly_listeners: 37_478_338,
    verified: true,
  },
  [JUICE_WRLD]: {
    about_loaded: true,
    gallery_image:
      "https://i.scdn.co/image/ab6772690000c46ca743ee78dc221060416dd7fa",
    image: "https://i.scdn.co/image/ab6761610000e5eb23a60030944f7853c21565ef",
    monthly_listeners: 29_760_560,
    verified: true,
  },
};

export const DEMO = {
  track,
  // The clip runs from 2:21.5 to 2:49.4 of the song.
  audio: { file: "go-clip.m4a", from_ms: 141_517, to_ms: 169_378 },
  motion_cover:
    "https://mvod.itunes.apple.com/itunes-assets/HLSVideo116/v4/59/37/8a/59378a47-d9fe-a39f-b206-ee03df4a9211/P635442230_Anull_video_gr240_sdr_768x768-.mp4",
  canvas:
    "https://canvaz.scdn.co/upload/licensor/5bSw7fRotCnRCcO9br14W5/video/c91208a4faed4dbc9c58aeb42e484e30.cnvs.mp4",
  context: { uri: SYNCED, route: `playlist:${SYNCED.slice(17)}` },
  profile: {
    id: "demo",
    display_name: "Arashii",
    images: [{ url: demoAsset("avatar.jpg") }],
  } as Profile,
  artists: track.artists.map((artist) => ({
    ...artist,
    ...about[artist.id!],
  })),
  about,
  liked_count: 0,
  lyrics: {
    source: "lyssna",
    song_id: "01a1f306-f3b9-77ea-908d-36d8dc4179bb",
    credits: [
      {
        user_id: "01a1edc4-60e5-7ba1-95c7-561b44aededc",
        username: "Arashii",
        avatar_url:
          "https://cdn.discordapp.com/avatars/622852916092469278/a_392101793a996172ff826e7dd3556cbb.gif?size=256",
        share: 100,
        text_share: 100,
        timing_share: 100,
        original: true,
      },
    ],
  } as Partial<Lyrics>,
  credits: {
    name: track.name,
    groups: [
      {
        name: "Artist",
        credits: [
          {
            name: "The Kid LAROI",
            roles: ["Main Artist"],
            uri: `spotify:artist:${KID_LAROI}`,
          },
          {
            name: "Juice WRLD",
            roles: ["Main Artist"],
            uri: `spotify:artist:${JUICE_WRLD}`,
          },
        ],
      },
    ],
    sources: [],
  },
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
