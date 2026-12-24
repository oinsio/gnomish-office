import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Сборка страницы. */
export default defineConfig({
  root: resolve(import.meta.dirname, "src/app"),
  plugins: [react()],
  build: {
    outDir: resolve(import.meta.dirname, "dist/page"),
    emptyOutDir: true,
    license: { fileName: "licenses.md" },
  },
});
