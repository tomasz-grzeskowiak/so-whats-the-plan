import { defineConfig } from "vite";
export default defineConfig({ root: "site", base: "./", build: { outDir: "../dist", emptyOutDir: true, target: "es2022", assetsInlineLimit: 0 } });
