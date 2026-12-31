import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** Writes dist/sw.js: the service worker with the list of files that it keeps on the device. */
const offline = (): Plugin => ({
  name: "offline", apply: "build",
  writeBundle() {
    const files = readdirSync("dist", { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
      .map((f) => `${f.parentPath}/${f.name}`.replaceAll("\\", "/").replace(/^dist\//, ""))
      .filter((f) => f !== "sw.js" && f !== "share.jpg").sort(); // share.jpg is only for link previews
    const worker = readFileSync("site/sw.js", "utf8"), hash = createHash("sha256").update(worker);
    for (const f of files) hash.update(f).update(readFileSync(`dist/${f}`));
    const list = files.map((f) => (f === "index.html" ? "./" : f));
    writeFileSync("dist/sw.js", worker.replace("__FILES__", JSON.stringify(list)).replace("__VERSION__", hash.digest("hex").slice(0, 12)));
  },
});

export default defineConfig({ root: "site", base: "./", plugins: [offline()], build: { outDir: "../dist", emptyOutDir: true, target: "es2022", assetsInlineLimit: 0 } });
