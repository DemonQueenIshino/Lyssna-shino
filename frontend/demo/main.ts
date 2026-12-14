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
// have passed; a Canvas still loading reads as a frozen one. A song without
// a Canvas or animated cover shows no video, so it waits only briefly.
async function loaded() {
  const start = performance.now();
  await Promise.race([
    document.fonts.ready,
    new Promise((done) => setTimeout(done, 3000)),
  ]);
  while (performance.now() < start + 6000) {
    const videos = [...document.querySelectorAll("video")];
    if (
      videos.length ? videos.every(buffered) : performance.now() > start + 300
    )
      return;
    await new Promise((done) => setTimeout(done, 50));
  }
}

// The demo opens on the lyrics, as the app looks mid-song. A click before
// the first song arrives is undone by the start-up route, so it retries.
let tries = 0,
  clicked = -Infinity;
const openLyrics = setInterval(async () => {
  if (document.querySelector(".center-panel.showing-lyrics")) {
    clearInterval(openLyrics);
    await loaded();
    begin();
    await frames(2);
    window.parent.postMessage({ type: "lyssna-demo", ready: true }, "*");
    return;
  }
  if (++tries > 200) return clearInterval(openLyrics);
  // The button toggles, so give each click time to show before another.
  if (performance.now() < clicked + 300) return;
  const button = document.querySelector<HTMLButtonElement>(
    '.player-extras button[title="Lyrics"]',
  );
  if (!button) return;
  clicked = performance.now();
  button.click();
}, 50);
