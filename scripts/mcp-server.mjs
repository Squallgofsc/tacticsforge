import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import fs from "node:fs/promises";

const require = createRequire(import.meta.url);
const { MCP_TOOLS, callTool } = require("../dist-mcp/mcp/handlers.js");

const SERVER_INFO = { name: "tacticsforge-mcp", version: "0.1.0" };
const DEFAULT_PROTOCOL = "2024-11-05";

const io = {
  readTextFile: (path) => fs.readFile(path, "utf8"),
  writeTextFile: (path, content) => fs.writeFile(path, content, "utf8"),
};

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

const rl = createInterface({ input: process.stdin, terminal: false });

let pending = 0;
let stdinClosed = false;

function maybeExit() {
  if (stdinClosed && pending === 0) process.exit(0);
}

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (trimmed.length === 0) return;
  let request;
  try {
    request = JSON.parse(trimmed);
  } catch {
    return;
  }
  if (typeof request !== "object" || request === null) return;
  const { id, method, params } = request;
  if (id === undefined || id === null) return;

  try {
    switch (method) {
      case "initialize":
        send({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: params?.protocolVersion ?? DEFAULT_PROTOCOL,
            capabilities: { tools: {} },
            serverInfo: SERVER_INFO,
          },
        });
        break;
      case "ping":
        send({ jsonrpc: "2.0", id, result: {} });
        break;
      case "tools/list":
        send({ jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } });
        break;
      case "tools/call": {
        pending += 1;
        callTool(io, String(params?.name ?? ""), params?.arguments ?? {})
          .then((result) => send({ jsonrpc: "2.0", id, result }))
          .catch((error) =>
            send({ jsonrpc: "2.0", id, error: { code: -32603, message: String(error?.message ?? error) } })
          )
          .finally(() => {
            pending -= 1;
            maybeExit();
          });
        break;
      }
      default:
        send({ jsonrpc: "2.0", id, error: { code: -32601, message: `méthode inconnue : ${method}` } });
    }
  } catch (error) {
    send({ jsonrpc: "2.0", id, error: { code: -32603, message: String(error?.message ?? error) } });
  }
});

rl.on("close", () => {
  stdinClosed = true;
  maybeExit();
});
