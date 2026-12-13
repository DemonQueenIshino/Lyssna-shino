import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import base from "./vite.config";

// The website's live demo: the real interface on a stand-in backend.
export default mergeConfig(base, {
  base: "./",
  server: { port: 1421 },
  build: {
    outDir: "../dist-demo",
    rolldownOptions: {
      input: fileURLToPath(new URL("./frontend/demo.html", import.meta.url)),
    },
  },
});
