import { loadGame, ValidationError } from "../core/load";

export interface McpIo {
  readTextFile(path: string): Promise<string>;
  writeTextFile(path: string, content: string): Promise<void>;
}

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ToolCallResult {
  content: { type: "text"; text: string }[];
  isError?: boolean;
}

function text(result: string, isError = false): ToolCallResult {
  return { content: [{ type: "text", text: result }], ...(isError ? { isError: true } : {}) };
}

function resolveWithin(root: string, relative: string): string | null {
  if (relative.length === 0) return null;
  const segments: string[] = [];
  for (const segment of relative.split("/")) {
    if (segment.length === 0 || segment === ".") continue;
    if (segment === "..") return null;
    segments.push(segment);
  }
  if (segments.length === 0) return null;
  const joiner = root.endsWith("/") ? "" : "/";
  return `${root}${joiner}${segments.join("/")}`;
}

async function readJson(io: McpIo, path: string): Promise<unknown> {
  const raw = await io.readTextFile(path);
  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError(`${path}: invalid JSON`);
  }
}

async function readMapFiles(io: McpIo, root: string, gameRaw: unknown): Promise<Record<string, unknown>> {
  if (typeof gameRaw !== "object" || gameRaw === null) throw new ValidationError("game.json: not an object");
  const mapsIndex = (gameRaw as Record<string, unknown>)["maps"];
  if (typeof mapsIndex !== "object" || mapsIndex === null) throw new ValidationError(`game.json: "maps" must be an object`);
  const result: Record<string, unknown> = {};
  for (const [mapId, mapPath] of Object.entries(mapsIndex as Record<string, unknown>)) {
    if (typeof mapPath !== "string") throw new ValidationError(`game.json: maps."${mapId}" must be a path string`);
    result[mapId] = await readJson(io, resolveWithin(root, mapPath) ?? "");
  }
  return result;
}

export async function validateProject(io: McpIo, root: string): Promise<ToolCallResult> {
  let gameRaw: unknown;
  try {
    gameRaw = await readJson(io, resolveWithin(root, "game.json") ?? "");
    const maps = await readMapFiles(io, root, gameRaw);
    const { game, maps: loadedMaps } = loadGame(gameRaw, maps);
    const units = loadedMaps.reduce((total, map) => total + map.units.length, 0);
    const events = loadedMaps.reduce((total, map) => total + map.events.length, 0);
    return text(
      [
        `Projet valide : ${game.title}`,
        `terrains=${game.terrain.length} classes=${game.classes.length} objets=${game.items.length} compétences=${game.skills.length}`,
        `cartes=${loadedMaps.length} unités=${units} événements=${events}`,
      ].join("\n")
    );
  } catch (error) {
    if (error instanceof ValidationError) return text(error.message, true);
    return text(String(error), true);
  }
}

export const MCP_TOOLS: McpTool[] = [
  {
    name: "validate_project",
    description:
      "Valide un projet TacticsForge (dossier contenant game.json et maps/). Retourne un résumé si le projet est valide, sinon l'erreur de validation détaillée avec suggestion « did you mean ».",
    inputSchema: {
      type: "object",
      properties: { root: { type: "string", description: "Chemin absolu du dossier du projet" } },
      required: ["root"],
    },
  },
  {
    name: "read_game",
    description: "Lit le game.json d'un projet TacticsForge et le retourne en JSON indenté.",
    inputSchema: {
      type: "object",
      properties: { root: { type: "string", description: "Chemin absolu du dossier du projet" } },
      required: ["root"],
    },
  },
  {
    name: "read_map",
    description: "Lit une carte d'un projet TacticsForge (via l'index maps de game.json) et la retourne en JSON indenté.",
    inputSchema: {
      type: "object",
      properties: {
        root: { type: "string", description: "Chemin absolu du dossier du projet" },
        map: { type: "string", description: "Identifiant de la carte (clé de maps dans game.json)" },
      },
      required: ["root", "map"],
    },
  },
  {
    name: "write_project_file",
    description:
      "Écrit un fichier .json dans le dossier du projet (uniquement à l'intérieur du dossier, extension .json). Revalide le projet après écriture.",
    inputSchema: {
      type: "object",
      properties: {
        root: { type: "string", description: "Chemin absolu du dossier du projet" },
        path: { type: "string", description: "Chemin relatif dans le projet (ex. maps/chapter1.json)" },
        content: { type: "string", description: "Contenu JSON du fichier" },
      },
      required: ["root", "path", "content"],
    },
  },
];

export async function callTool(io: McpIo, name: string, args: Record<string, unknown>): Promise<ToolCallResult> {
  try {
    switch (name) {
      case "validate_project":
        return await validateProject(io, str(args["root"]));
      case "read_game": {
        const root = str(args["root"]);
        const raw = await io.readTextFile(resolveWithin(root, "game.json") ?? "");
        return text(JSON.stringify(JSON.parse(raw), null, 2));
      }
      case "read_map": {
        const root = str(args["root"]);
        const mapId = str(args["map"]);
        const gameRaw = await readJson(io, resolveWithin(root, "game.json") ?? "");
        if (typeof gameRaw !== "object" || gameRaw === null) return text("game.json: not an object", true);
        const mapsIndex = (gameRaw as Record<string, unknown>)["maps"];
        if (typeof mapsIndex !== "object" || mapsIndex === null) return text(`game.json: "maps" must be an object`, true);
        const mapPath = (mapsIndex as Record<string, unknown>)[mapId];
        if (typeof mapPath !== "string") return text(`carte inconnue : "${mapId}"`, true);
        const raw = await io.readTextFile(resolveWithin(root, mapPath) ?? "");
        return text(JSON.stringify(JSON.parse(raw), null, 2));
      }
      case "write_project_file": {
        const root = str(args["root"]);
        const relative = str(args["path"]);
        const content = str(args["content"]);
        if (!relative.endsWith(".json")) return text("seuls les fichiers .json peuvent être écrits", true);
        const target = resolveWithin(root, relative);
        if (!target) return text(`chemin interdit : "${relative}"`, true);
        JSON.parse(content);
        await io.writeTextFile(target, content);
        const validation = await validateProject(io, root);
        return text(
          `Fichier écrit : ${relative}\n${
            validation.isError
              ? `Validation en échec :\n${validation.content[0].text}`
              : `Validation : OK\n${validation.content[0].text}`
          }`,
          validation.isError
        );
      }
      default:
        return text(`outil inconnu : "${name}"`, true);
    }
  } catch (error) {
    return text(String((error as Error).message ?? error), true);
  }
}

function str(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) throw new ValidationError("argument string requis");
  return value;
}
