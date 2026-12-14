// Compiles crates/creator-web to WebAssembly for the website's TTML Creator
// and writes the bindings into frontend/creator-web/engine. The output is
// committed so the web build needs no Rust toolchain; rerun after changing
// src/lyric_parse.rs, src/pcm_dsp.rs, src/beat.rs or the crate.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "frontend", "creator-web", "engine");
const run = (command, args) =>
  execFileSync(command, args, { cwd: root, stdio: "inherit" });

run("cargo", [
  "build",
  "--locked",
  "--profile",
  "wasm",
  "-p",
  "creator-web",
  "--target",
  "wasm32-unknown-unknown",
]);
const staging = mkdtempSync(join(tmpdir(), "creator-web-"));
try {
  run("wasm-bindgen", [
    join(root, "target", "wasm32-unknown-unknown", "wasm", "creator_web.wasm"),
    "--target",
    "web",
    "--omit-default-module-path",
    "--out-dir",
    staging,
  ]);
  for (const name of ["creator_web.js", "creator_web.d.ts", "creator_web_bg.wasm"])
    copyFileSync(join(staging, name), join(out, name));
} finally {
  rmSync(staging, { recursive: true, force: true });
}
