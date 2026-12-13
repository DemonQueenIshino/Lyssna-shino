import "./backend";
import "./demo.css";
import "../main";

// The demo opens on the lyrics, as the app looks mid-song. A click before
// the first song arrives is undone by the start-up route, so it retries.
let tries = 0;
const openLyrics = setInterval(() => {
  if (document.querySelector(".center-panel.showing-lyrics")) {
    clearInterval(openLyrics);
    // Let the lyrics settle before the website swaps its video for this.
    setTimeout(
      () =>
        window.parent.postMessage({ type: "lyssna-demo", ready: true }, "*"),
      600,
    );
    return;
  }
  if (++tries > 40) return clearInterval(openLyrics);
  document
    .querySelector<HTMLButtonElement>('.player-extras button[title="Lyrics"]')
    ?.click();
}, 250);
