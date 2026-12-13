import { describe, expect, it } from "vitest";
import { callTool, MCP_TOOLS } from "../src/mcp/handlers";

const GAME = {
  title: "Test",
  formatVersion: 1,
  terrainLegend: { ".": "plain" },
  terrain: [{ id: "plain", name: "Plaine", color: "#7ec850", moveCost: 1, defenseBonus: 0 }],
  classes: [{ id: "knight", name: "Chevalier", color: "#2f6fd0", maxHp: 30, attack: 12, defense: 8, moveRange: 4, minRange: 1, maxRange: 1 }],
  items: [],
  skills: [],
  maps: { chapter1: "maps/chapter1.json" },
};

const MAP = {
  name: "Chapitre 1",
  width: 3,
  height: 2,
  rows: ["...", "..."],
  units: [{ id: "hero", name: "Héros", class: "knight", side: "player", x: 0, y: 0 }],
};

function makeIo(files: Map<string, string>) {
  return {
    readTextFile: async (path: string) => {
      const content = files.get(path);
      if (content === undefined) throw new Error(`ENOENT: ${path}`);
      return content;
    },
    writeTextFile: async (path: string, content: string) => {
      files.set(path, content);
    },
  };
}

function projectFiles(mapJson = JSON.stringify(MAP, null, 2)): Map<string, string> {
  return new Map([
    ["/proj/game.json", JSON.stringify(GAME, null, 2)],
    ["/proj/maps/chapter1.json", mapJson],
  ]);
}

describe("mcp handlers", () => {
  it("lists tools with schemas", () => {
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual(["validate_project", "read_game", "read_map", "write_project_file"]);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema["type"]).toBe("object");
    }
  });

  it("validates a correct project", async () => {
    const result = await callTool(makeIo(projectFiles()), "validate_project", { root: "/proj" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Projet valide : Test");
    expect(result.content[0].text).toContain("unités=1");
  });

  it("reports validation errors with suggestions", async () => {
    const broken = JSON.parse(JSON.stringify(MAP));
    broken.units[0].clsss = "knight";
    const result = await callTool(makeIo(projectFiles(JSON.stringify(broken))), "validate_project", { root: "/proj" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('did you mean "class"');
  });

  it("reports invalid JSON", async () => {
    const result = await callTool(makeIo(projectFiles("{ not json")), "validate_project", { root: "/proj" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("invalid JSON");
  });

  it("reads game and map files", async () => {
    const io = makeIo(projectFiles());
    const game = await callTool(io, "read_game", { root: "/proj" });
    expect(JSON.parse(game.content[0].text).title).toBe("Test");
    const map = await callTool(io, "read_map", { root: "/proj", map: "chapter1" });
    expect(JSON.parse(map.content[0].text).name).toBe("Chapitre 1");
    const unknown = await callTool(io, "read_map", { root: "/proj", map: "nope" });
    expect(unknown.isError).toBe(true);
  });

  it("writes files inside the project and revalidates", async () => {
    const files = projectFiles();
    const io = makeIo(files);
    const updated = JSON.stringify({ ...MAP, name: "Chapitre renommé" }, null, 2);
    const result = await callTool(io, "write_project_file", { root: "/proj", path: "maps/chapter1.json", content: updated });
    expect(result.isError).toBeUndefined();
    expect(result.content[0].text).toContain("Validation : OK");
    expect(JSON.parse(files.get("/proj/maps/chapter1.json")!).name).toBe("Chapitre renommé");
  });

  it("rejects writes outside the project and non-json files", async () => {
    const io = makeIo(projectFiles());
    const traversal = await callTool(io, "write_project_file", { root: "/proj", path: "../evil.json", content: "{}" });
    expect(traversal.isError).toBe(true);
    expect(traversal.content[0].text).toContain("chemin interdit");
    const script = await callTool(io, "write_project_file", { root: "/proj", path: "evil.js", content: "[]" });
    expect(script.isError).toBe(true);
    expect(script.content[0].text).toContain(".json");
  });

  it("rejects unknown tools and bad arguments", async () => {
    const io = makeIo(projectFiles());
    const unknown = await callTool(io, "nope", {});
    expect(unknown.isError).toBe(true);
    const missing = await callTool(io, "validate_project", {});
    expect(missing.isError).toBe(true);
  });
});
