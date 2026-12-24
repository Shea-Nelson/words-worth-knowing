import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/words-worth-knowing/",
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
