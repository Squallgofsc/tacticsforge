# Serveur MCP d'édition assistée par IA

> English version: [en/MCP.md](en/MCP.md)

TacticsForge expose un serveur **MCP (Model Context Protocol)** permettant à un assistant IA (Claude Desktop, éditeur compatible MCP, etc.) de lire, valider et modifier un projet directement dans son dossier. Implémentation **sans aucune dépendance** : JSON-RPC 2.0 sur stdio, cœur de validation TypeScript partagé avec le moteur.

## Installation

```bash
npm run build:mcp   # compile src/core + src/mcp vers dist-mcp/
npm run mcp         # compile puis démarre le serveur (stdio)
```

## Outils exposés

| Outil | Arguments | Effet |
| --- | --- | --- |
| `validate_project` | `root` | Valide `game.json` + toutes les cartes ; retourne un résumé ou l'erreur de validation (avec suggestion « did you mean ») |
| `read_game` | `root` | Retourne le `game.json` indenté |
| `read_map` | `root`, `map` | Retourne la carte désignée par l'index `maps` de `game.json` |
| `write_project_file` | `root`, `path`, `content` | Écrit un `.json` **à l'intérieur du dossier projet uniquement** (traversée `..` refusée, autres extensions refusées), puis revalide le projet |

Le flux typique d'édition assistée par IA : `read_game` / `read_map` → modification proposée → `write_project_file` (la revalidation immédiate renvoie l'erreur exacte si la modification casse le format).

## Configuration côté client (exemple)

```json
{
  "mcpServers": {
    "tacticsforge": {
      "command": "node",
      "args": ["/chemin/vers/tacticsforge/scripts/mcp-server.mjs"]
    }
  }
}
```

Exécuter `npm run build:mcp` au préalable ; les chemins de projets sont passés en argument de chaque appel d'outil (`root` absolu).

## Architecture

- `src/mcp/handlers.ts` : outils purs, sans API Node, entrée/sortie injectée (`McpIo`) — testables en mémoire.
- `scripts/mcp-server.mjs` : colle stdio JSON-RPC 2.0 (`initialize`, `ping`, `tools/list`, `tools/call`), système de fichiers via `node:fs`.
- `tsconfig.mcp.json` : compilation CommonJS vers `dist-mcp/` (le projet est en `"type": "module"`, `scripts/mcp-cjs-marker.mjs` pose le marqueur).

Note d'architecture : cette réimplémentation s'inspire de la leçon d'OpenTacticsEngine (exposer le validateur à l'IA plutôt que des éditeurs boîte noire), sans copier son code (GPL-3.0).
