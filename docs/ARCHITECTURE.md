# Architecture

> English version: [en/ARCHITECTURE.md](en/ARCHITECTURE.md)

## Cible (v1)

```
apps/
  editor/       éditeur de projets (web ou Tauri)         — phase 3
  runtime/      application qui joue un projet            — le src/ actuel en est le noyau
packages/
  core/         règles pures : format, validation, grille, combat, moteur (zéro dépendance DOM)
  render/       rendu canvas ; futur : WebGL, backends multiples
games/
  demo/         projet d'exemple, sert de fixture de test
docs/
  PROJECT_FORMAT.md   spécification du format (contrat entre éditeur et runtime)
```

Règle de dépendance : `core` ne dépend de rien ; `render` dépend de `core` ; les applications dépendent des deux. Le même `core` servira au runtime, à l'éditeur, aux futurs outils (validateur CLI, import/export) et à un éventuel serveur MCP d'édition assistée.

## Décisions actuelles

| Décision | Justification |
| --- | --- |
| TypeScript, runtime web-first | SRPG Studio est Windows-only : la distribution navigateur est l'argument différenciant n°1 ; Tauri/Électron étendra au desktop sans dupliquer le code |
| JSON strict avec erreurs pédagogiques | leçon d'OpenTacticsEngine (doc publique), réimplémentée sans copier son code (GPL-3.0) |
| Système d'événements en données, pas en code | leçon commune à LT-Maker et OTE : c'est le module qui décide de la longévité de l'éditeur (phase 4) |
| Aucun asset binaire dans le noyau | le projet de démo rend avec des couleurs ; les sprites arriveront derrière une interface de ressources |
| État de partie cloné au chargement | les fichiers projet restent immuables pendant une partie ; la sauvegarde (v1) sérialisera l'état, pas les fichiers |

## Ce que l'audit a écarté

- **Réutiliser le code de LT-Maker (MIT)** : licence compatible, mais Python/pygame impose un redistribuable lourd et un UI daté ; on garde le MIT de notre dépôt pour un usage totalement libre.
- **Copier le code d'OpenTacticsEngine** : GPL-3.0 contaminant ; seule sa documentation publique a servi de source d'enseignement, conformément à la méthode clean room.
