import { defineConfig, type Plugin } from "vite";
import { resolve } from "node:path";
import { cpSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

function copyDemoAssets(): Plugin {
  return {
    name: "copy-demo-assets",
    closeBundle(): void {
      const source = resolve(root, "games/demo");
      const target = resolve(root, "dist/games/demo");
      if (existsSync(source)) cpSync(source, target, { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [copyDemoAssets()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, "index.html"),
        editor: resolve(root, "editor.html"),
      },
    },
  },
});
