import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Frontend lives in web/. Dev server proxies /api to the Fastify backend.
// Target uses 127.0.0.1 (not localhost) to avoid IPv6 resolution here.
export default defineConfig({
  root: "web",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:3001",
    },
  },
});
