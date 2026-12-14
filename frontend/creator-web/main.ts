import "@fontsource/metropolis/latin-500.css";
import "@fontsource/metropolis/latin-700.css";
import { openCreator, prepare } from "./backend";
import "./creator-web.css";

const ACCEPT = ".mp3,.ogg,.oga,.opus,.flac,.wav,.m4a,.aac,.webm,audio/*";

const start = document.createElement("main");
start.className = "creator-start";
start.innerHTML = `
  <a class="creator-start-home" href="/">Lyssna</a>
  <h1>TTML Creator</h1>
  <p>Time lyrics word by word against your own copy of a song, then save the .ttml file. The song stays on this computer; nothing is uploaded.</p>
  <label class="creator-start-drop">
    <input type="file" accept="${ACCEPT}" />
    <span class="creator-start-button"><span>Choose a song file</span></span>
    <span class="creator-start-hint">or drop it here · MP3, OGG, Opus, FLAC, WAV, M4A</span>
  </label>
  <p class="creator-start-small">Timing is done with the keyboard, so the creator needs a computer screen.</p>
  <p class="creator-start-status" role="status"></p>
`;
document.body.append(start);
const input = start.querySelector("input")!;
const status = start.querySelector<HTMLElement>(".creator-start-status")!;
const drop = start.querySelector<HTMLElement>(".creator-start-drop")!;

const waitFor = <T>(find: () => T | null | undefined, ms = 15_000) =>
  new Promise<T>((done, fail) => {
    const until = performance.now() + ms;
    const step = () => {
      const found = find();
      if (found) return done(found);
      if (performance.now() > until) return fail(new Error("timed out"));
      setTimeout(step, 50);
    };
    step();
  });

// Parts of the creator that need the Lyssna app, an account, or a server
// the browser can't reach.
const APP_ONLY = new Set([
  "Submit to Lyssna",
  "Use for this song",
  "Genius",
  "Reset to source",
  "Start from current lyrics",
  "Auto romanize",
  "Auto translate",
]);
function hideAppOnly() {
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    ".ttml-creator button:not([data-web-hidden])",
  ))
    if (APP_ONLY.has(button.textContent?.trim() ?? "")) {
      button.dataset.webHidden = "";
      button.hidden = true;
    }
}

let busy = false;
async function begin(file: File) {
  if (busy) return;
  busy = true;
  status.textContent = `Reading ${file.name}…`;
  try {
    await prepare(file);
  } catch (error) {
    busy = false;
    status.textContent = `${error instanceof Error ? error.message : error}. Try another file.`;
    return;
  }
  await import("../main");
  // A click before the app has settled is undone by its start-up route, and
  // the button toggles, so give each click time to show before another.
  let clicked = -Infinity;
  await waitFor(() => {
    if (document.querySelector(".ttml-creator")) return true;
    if (performance.now() < clicked + 400) return false;
    const open = document.querySelector<HTMLButtonElement>(
      ".player-extras button.ttml-button",
    );
    if (open) {
      clicked = performance.now();
      open.click();
    }
    return false;
  });
  const audio = await waitFor(() =>
    [...document.querySelectorAll<HTMLInputElement>('input[type="file"]')].find(
      (field) => field.accept.includes(".mp3") && !start.contains(field),
    ),
  );
  await waitFor(() =>
    document.querySelector<HTMLButtonElement>('button[aria-label="Load audio"]:not(:disabled)'),
  );
  const files = new DataTransfer();
  files.items.add(file);
  audio.files = files.files;
  audio.dispatchEvent(new Event("change", { bubbles: true }));
  hideAppOnly();
  new MutationObserver(hideAppOnly).observe(document.body, {
    childList: true,
    subtree: true,
  });
  start.remove();
}

input.addEventListener("change", () => {
  const file = input.files?.[0];
  if (file) void begin(file);
});
for (const type of ["dragenter", "dragover"])
  drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.add("over");
  });
for (const type of ["dragleave", "drop"])
  drop.addEventListener(type, () => drop.classList.remove("over"));
drop.addEventListener("drop", (event) => {
  event.preventDefault();
  const file = (event as DragEvent).dataTransfer?.files[0];
  if (file) void begin(file);
});
