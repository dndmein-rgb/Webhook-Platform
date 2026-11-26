import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      // Same origin in dev, so the refresh cookie (path=/v1/auth) is sent.
      "/v1": { target: process.env.API_URL ?? "http://localhost:3000", changeOrigin: false },
    },
  },
});
