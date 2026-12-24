import { defineConfig } from "vite";

/** Сборка сервера. Библиотеки входят внутрь, поэтому человеку не нужно их устанавливать. */
export default defineConfig({
  build: {
    ssr: "src/app/main.ts",
    outDir: "dist/server",
    emptyOutDir: true,
    license: { fileName: "licenses.md" },
    // Vite нужен только ключу --dev, а он работает из исходного кода.
    rolldownOptions: { external: ["vite"] },
  },
  ssr: { noExternal: true, target: "node" },
});
