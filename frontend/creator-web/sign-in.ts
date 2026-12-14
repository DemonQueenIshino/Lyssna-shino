import { SIGN_IN_EVENT } from "../sign-in-request";
import { API, KEY, accountChanged } from "./backend";

const AUTH_PAGE = /^\/(login|register|reset|verify)\/?$/;
const CLOSE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`;

let dialog: HTMLDialogElement | undefined;

async function signedIn() {
  try {
    const response = await fetch(`${API}/v1/me`, {
      headers: { "Lyssna-Key": KEY },
      credentials: "include",
    });
    return response.ok;
  } catch {
    return false;
  }
}

function build() {
  const shell = document.createElement("dialog");
  shell.className = "creator-sign-in";
  shell.setAttribute("aria-label", "Sign in to Lyssna");
  shell.innerHTML = `
    <button type="button" class="creator-sign-in-close" aria-label="Close">${CLOSE}</button>
    <iframe title="Sign in to Lyssna"></iframe>
  `;
  const frame = shell.querySelector("iframe")!;
  shell.querySelector("button")!.addEventListener("click", () => shell.close());
  shell.addEventListener("click", (event) => {
    if (event.target === shell) shell.close();
  });
  // Signing in ends on the return page; any page but the sign-in ones means
  // it is done or the visitor wandered off, and the account tells which.
  frame.addEventListener("load", async () => {
    let path = "";
    try {
      path = frame.contentWindow?.location.pathname ?? "";
    } catch {}
    if (!path || AUTH_PAGE.test(path)) return;
    shell.classList.add("checking");
    const done = await signedIn();
    shell.classList.remove("checking");
    if (done) finish();
  });
  window.addEventListener("message", (event) => {
    if (
      event.origin === location.origin &&
      event.source === frame.contentWindow &&
      event.data?.type === "lyssna:sign-in-close"
    )
      shell.close();
  });
  // Discord and GitHub finish in their own window; coming back here ends it.
  window.addEventListener("focus", async () => {
    if (shell.open && (await signedIn())) finish();
  });
  document.body.append(shell);
  return shell;
}

function finish() {
  dialog?.close();
  accountChanged();
}

export function openSignIn(page: "login" | "register" = "login") {
  dialog ??= build();
  const frame = dialog.querySelector("iframe")!;
  frame.src = `/${page}?embed&client=creator&return=${encodeURIComponent("/account")}`;
  if (!dialog.open) dialog.showModal();
}

// Registered before the creator's own keys, which would take Escape and
// shortcuts typed while the dialog has focus.
window.addEventListener(
  "keydown",
  (event) => {
    if (!dialog?.open) return;
    event.stopImmediatePropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
    }
  },
  true,
);

window.addEventListener(SIGN_IN_EVENT, (event) =>
  openSignIn(
    (event as CustomEvent).detail === "register" ? "register" : "login",
  ),
);
