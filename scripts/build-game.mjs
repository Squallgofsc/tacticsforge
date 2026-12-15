import { build } from "vite";
import fs from "node:fs";
import path from "node:path";

const projectArg = process.argv[2] ?? "games/demo";
const projectDir = path.resolve(projectArg);
const gameFile = path.join(projectDir, "game.json");

if (!fs.existsSync(gameFile)) {
  console.error(`Projet introuvable : ${gameFile}`);
  process.exit(1);
}

const gameRaw = JSON.parse(fs.readFileSync(gameFile, "utf8"));
const maps = gameRaw.maps ?? {};
const mapImports = [];
const mapEntries = [];
let index = 0;
for (const [mapId, file] of Object.entries(maps)) {
  const name = `map${index}`;
  index += 1;
  mapImports.push(`import ${name} from "../${file}";`);
  mapEntries.push(`  ${JSON.stringify(mapId)}: ${name},`);
}

const standaloneDir = path.join(projectDir, ".standalone");
fs.mkdirSync(standaloneDir, { recursive: true });
const srcRelative = path.relative(standaloneDir, path.resolve("src")).split(path.sep).join("/");

const mediaMimes = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".svg", "image/svg+xml"],
  [".ogg", "audio/ogg"],
  [".mp3", "audio/mpeg"],
  [".wav", "audio/wav"],
  [".ttf", "font/ttf"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);
const embeddedEntries = [];
const assetsDir = path.join(projectDir, "assets");
if (fs.existsSync(assetsDir)) {
  const walk = (dir, prefix) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), rel);
      else {
        const ext = path.extname(entry.name).toLowerCase();
        const mime = mediaMimes.get(ext);
        if (!mime) continue;
        embeddedEntries.push([`assets/${rel}`, mime, fs.readFileSync(path.join(dir, entry.name)).toString("base64")]);
      }
    }
  };
  walk(assetsDir, "");
}
const assetsLines = embeddedEntries.map(([p, mime, b]) => `  ${JSON.stringify(p)}: "data:${mime};base64,${b}",`);
fs.writeFileSync(
  path.join(standaloneDir, "assets.ts"),
  `const embeddedAssets: Record<string, string> = {\n${assetsLines.join("\n")}\n};\nexport default embeddedAssets;\n`,
);

const main = [
  `import { GameEngine } from "${srcRelative}/core/engine";`,
  `import { loadGame } from "${srcRelative}/core/load";`,
  `import { mountRuntime } from "${srcRelative}/runtime/app";`,
  `import "${srcRelative}/style.css";`,
  `import gameRaw from "../game.json";`,
  `import embeddedAssets from "./assets";`,
  ...mapImports,
  ``,
  `const mapFiles = {`,
  ...mapEntries,
  `};`,
  `const { game, maps } = loadGame(gameRaw, mapFiles);`,
  `const engine = new GameEngine(game, maps);`,
  `const title = document.createElement("h1");`,
  `title.textContent = game.title;`,
  `document.body.append(title);`,
  `mountRuntime(document.body, engine, { events: maps[0]?.events ?? [], plugins: game.plugins, assetsBase: "", embeddedAssets });`,
  ``,
].join("\n");
fs.writeFileSync(path.join(standaloneDir, "main.ts"), main);

const html = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${String(gameRaw.title ?? "TacticsForge").replace(/</g, "&lt;")}</title>
  </head>
  <body>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
`;
fs.writeFileSync(path.join(standaloneDir, "index.html"), html);

const outDir = path.join(projectDir, "dist-game");
await build({
  configFile: false,
  root: standaloneDir,
  base: "./",
  build: {
    outDir,
    emptyOutDir: true,
    rollupOptions: { input: path.join(standaloneDir, "index.html") },
  },
});

const indexPath = path.join(outDir, "index.html");
let outHtml = fs.readFileSync(indexPath, "utf8");
outHtml = outHtml.replace(/<link rel="modulepreload"[^>]*href="[^"]*">\n?/g, "");
const jsMatch = outHtml.match(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"><\/script>/);
if (jsMatch) {
  const js = fs.readFileSync(path.join(outDir, jsMatch[1]), "utf8").replace(/<\/script>/g, "<\\/script>");
  outHtml = outHtml.replace(jsMatch[0], `<script type="module">\n${js}\n</script>`);
  fs.rmSync(path.join(outDir, jsMatch[1]));
}
const cssMatch = outHtml.match(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)">/);
if (cssMatch) {
  const css = fs.readFileSync(path.join(outDir, cssMatch[1]), "utf8");
  outHtml = outHtml.replace(cssMatch[0], `<style>\n${css}\n</style>`);
  fs.rmSync(path.join(outDir, cssMatch[1]));
}
fs.writeFileSync(indexPath, outHtml);

const copyIgnores = new Set([".standalone", "dist-game"]);
for (const entry of fs.readdirSync(projectDir, { withFileTypes: true })) {
  if (copyIgnores.has(entry.name)) continue;
  const from = path.join(projectDir, entry.name);
  const to = path.join(outDir, entry.name);
  if (entry.isDirectory()) fs.cpSync(from, to, { recursive: true });
  else fs.copyFileSync(from, to);
}

console.log(`Jeu autonome généré dans ${path.relative(process.cwd(), outDir)}`);
