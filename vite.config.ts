import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import manifest from "./public/audio/manifest.json" with { type: "json" };
export default defineConfig({
  // Embed the lookup so the first tap can play synchronously on iOS.
  define: {
    __AUDIO_TERMS__: JSON.stringify(
      Object.fromEntries(
        Object.entries(manifest.entries).map(([id, entry]) => [
          id,
          entry.spokenText,
        ]),
      ),
    ),
  },
  base: process.env.VITE_BASE_PATH ?? "/GymnasticsTerms/",
  plugins: [react(), tailwindcss()],
});
