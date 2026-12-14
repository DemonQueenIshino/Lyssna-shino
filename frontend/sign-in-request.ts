export const SIGN_IN_EVENT = "lyssna:sign-in";

/** The website's creator answers with its sign-in dialog. */
export const askSignIn = (page: "login" | "register" = "login") =>
  window.dispatchEvent(new CustomEvent(SIGN_IN_EVENT, { detail: page }));
