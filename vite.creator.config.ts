import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import base from "./vite.config";

// lyssna.org/ttml-creator: the app's TTML Creator on a stand-in backend.
export default mergeConfig(base, {
  base: "/ttml-creator-app/",
  define: { __LYSSNA_WEB__: "true" },
  server: { port: 1422 },
  worker: { format: "es" },
  build: {
    outDir: "../dist-creator",
    rolldownOptions: {
      input: fileURLToPath(new URL("./frontend/ttml-creator.html", import.meta.url)),
    },
  },
});
