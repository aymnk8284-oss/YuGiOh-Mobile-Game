import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Static offline build only. No TanStack Start, no Nitro, no SSR, no server.
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
});
