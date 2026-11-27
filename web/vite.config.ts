import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
// dev-only builder feedback endpoint (DECISIONS D-41)
import { feedbackPlugin } from "./feedback/vite-plugin.mjs";

export default defineConfig({
  plugins: [react(), tailwindcss(), feedbackPlugin()],
  build: { target: "es2022", chunkSizeWarningLimit: 700 },
});
