import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    // Local development only: send API and media requests to `manage.py runserver`
    // (in production nginx does this). Override with VITE_API_PROXY if needed.
    proxy: {
      "/api": process.env.VITE_API_PROXY || "http://127.0.0.1:8000",
      "/media": process.env.VITE_API_PROXY || "http://127.0.0.1:8000",
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
