import { begin } from "./backend";
import "./demo.css";
import "../main";

const frames = (count: number) =>
  new Promise<void>((done) => {
    const step = () => (count-- > 0 ? requestAnimationFrame(step) : done());
    step();
  });

const buffered = (video: HTMLVideoElement) =>
  video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA ||
  video.error !== null ||
  !video.currentSrc;

// Every video on show has buffered and the fonts are in, or six seconds
// have passed; a Canvas still loading reads as a frozen one.
async function loaded() {
  const deadline = performance.now() + 6000;
  await Promise.race([
    document.fonts.ready,
    new Promise((done) => setTimeout(done, 3000)),
  ]);
  while (performance.now() < deadline) {
    const videos = [...document.querySelectorAll("video")];
    if (videos.length && videos.every(buffered)) return;
    await new Promise((done) => setTimeout(done, 100));
  }
}

// The demo opens on the lyrics, as the app looks mid-song. A click before
// the first song arrives is undone by the start-up route, so it retries.
let tries = 0;
const openLyrics = setInterval(async () => {
  if (document.querySelector(".center-panel.showing-lyrics")) {
    clearInterval(openLyrics);
    await loaded();
    begin();
    await frames(2);
    window.parent.postMessage({ type: "lyssna-demo", ready: true }, "*");
    return;
  }
  if (++tries > 40) return clearInterval(openLyrics);
  document
    .querySelector<HTMLButtonElement>('.player-extras button[title="Lyrics"]')
    ?.click();
}, 250);
