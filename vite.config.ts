import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Offline static build: relative asset paths so the app runs from any
// host (file://, Capacitor webview, or a static preview server).
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    // The Arena preview proxies through a per-session hostname; allow it.
    allowedHosts: true,
  },
  preview: {
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
