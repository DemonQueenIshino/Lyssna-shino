// The app opens a song's lyrics page from lyssna.org in a sheet over its
// window; the demo shows the same page in a frame over the interface.
const SITE =
  location.port === "1421" ? "http://localhost:4321" : location.origin;

const icon = (paths: string, size = 15) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

let open: (() => void) | undefined;

export function openSheet(path: string, onClose: () => void) {
  open?.();
  const page = new URL(path, SITE);
  page.searchParams.set("embed", "");
  page.searchParams.set("client", "demo");
  page.searchParams.set("opened", "");

  const backdrop = document.createElement("div");
  backdrop.className = "demo-sheet-backdrop";
  const sheet = document.createElement("div");
  sheet.className = "demo-sheet";
  const frame = document.createElement("iframe");
  frame.src = page.href;
  frame.title = "Lyssna lyrics";
  const actions = document.createElement("div");
  actions.className = "demo-sheet-actions";
  const button = (label: string, html: string, act: () => void) => {
    const element = document.createElement("button");
    element.type = "button";
    element.innerHTML = html;
    element.setAttribute("aria-label", label);
    element.addEventListener("click", act);
    return element;
  };
  const close = () => {
    open = undefined;
    backdrop.remove();
    removeEventListener("keydown", escape, true);
    onClose();
  };
  const escape = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
  };
  actions.append(
    button(
      "Open in browser",
      `${icon('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>')}<span>Open in browser</span>`,
      () => {
        let shown = new URL(page);
        try {
          shown = new URL(frame.contentWindow?.location.href ?? page.href);
        } catch {}
        for (const key of ["embed", "client", "opened"]) shown.searchParams.delete(key);
        window.open(shown.href, "_blank", "noopener");
      },
    ),
    button(
      "Close Lyssna song page",
      icon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', 18),
      close,
    ),
  );
  sheet.append(frame, actions);
  backdrop.append(sheet);
  // Like the app's sheet, which closes when it loses focus.
  backdrop.addEventListener("pointerdown", (event) => {
    if (event.target === backdrop) close();
  });
  addEventListener("keydown", escape, true);
  document.body.append(backdrop);
  open = close;
}
