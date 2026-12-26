import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === "analyze" &&
      import("rollup-plugin-visualizer").then((m) =>
        m.visualizer({ filename: "dist/stats.html", gzipSize: true }),
      ),
  ],
  server: {
    strictPort: true,
    proxy: {
      "/healthz": "http://127.0.0.1:" + (loadEnv(mode, "..", "").PORT || 4000),
      "/readyz": "http://127.0.0.1:" + (loadEnv(mode, "..", "").PORT || 4000),
      "/api": "http://127.0.0.1:" + (loadEnv(mode, "..", "").PORT || 4000),
    },
  },
}));
