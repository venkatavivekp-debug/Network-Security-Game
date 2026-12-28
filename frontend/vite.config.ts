import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "^/(auth|message|simulation|attack|security|admin|evaluation|puzzle)/": "http://127.0.0.1:8080",
    },
  },
});
