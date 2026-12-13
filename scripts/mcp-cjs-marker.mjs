import { mkdirSync, writeFileSync } from "node:fs";

mkdirSync("dist-mcp", { recursive: true });
writeFileSync("dist-mcp/package.json", JSON.stringify({ type: "commonjs" }, null, 2));
