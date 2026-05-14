import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// No paid build plugins: lovable-tagger removed so build uses only free tooling
// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    // In dev, /api/* is proxied to the Scan API so the app works without CORS or wrong port
    proxy: {
      "/api": {
        // target: "http://localhost:5201",
        target: "https://scanapi-latest-3.onrender.com",
        changeOrigin: true,
        timeout: 300000, // 5 min so /api/analysis/analyze (Ollama) does not get cut off
      },
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
