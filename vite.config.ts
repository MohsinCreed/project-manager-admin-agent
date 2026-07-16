import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Frontend lives in web/. Dev server proxies /api to the Fastify backend.
// Target uses 127.0.0.1 (not localhost) to avoid IPv6 resolution here.
export default defineConfig({
  root: "web",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./web/src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // AI transcript/matching steps call an LLM (Ollama can take minutes), so the
      // proxy must not time out a long request. timeout/proxyTimeout are generous,
      // and the error handler guarantees a JSON body so the client never sees an
      // empty response ("Unexpected end of JSON input").
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        timeout: 600_000,
        proxyTimeout: 600_000,
        configure: (proxy) => {
          proxy.on("error", (err, _req, res) => {
            const r = res as unknown as {
              writeHead?: (status: number, headers: Record<string, string>) => void;
              end?: (chunk: string) => void;
              headersSent?: boolean;
              destroy?: () => void;
            };
            if (r && typeof r.writeHead === "function" && !r.headersSent) {
              r.writeHead(504, { "Content-Type": "application/json" });
              r.end?.(JSON.stringify({ error: `Proxy error: ${err.message}` }));
            } else {
              r?.destroy?.();
            }
          });
        },
      },
    },
  },
});
