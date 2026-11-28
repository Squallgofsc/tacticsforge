# TacticsForge

Forge de RPG tactiques au tour par tour, open source, inspirée fonctionnellement de SRPG Studio — sans aucun code, asset ou marque d'aucun logiciel propriétaire.

## Vision

Un éditeur + un runtime multiplateforme (web-first) pour créer des SRPG à la Fire Emblem :

- **Éditeur** : base de données (unités, classes, objets, compétences), éditeur de cartes, éditeur d'événements
- **Runtime** : joue les projets, phase joueur / phase ennemie, IA, sauvegarde
- **Format de projet** : dossier JSON lisible et versionnable dans git, validation stricte avec messages d'erreur pédagogiques
- **Différenciation** : multiplateforme là où SRPG Studio est Windows-only, format ouvert là où il utilise une archive opaque

## État actuel (phase 4 — événements et narration)

- Spécification du format de projet v0 : [docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md)
- Noyau TypeScript : validation stricte, portée de déplacement (BFS), combat, moteur de phases
- **Système d'événements** : déclencheurs (début de carte, début de tour, visite de case, mort d'unité), commandes (dialogue, choix, variables, conditions, objectif, victoire/défaite), variables persistantes
- Rendu canvas sans assets (palette de couleurs) et boîtes de dialogue dans le runtime
- **Éditeur web** (`editor.html`) : base de données (terrains, classes), éditeur de cartes (peinture de terrain, placement d'unités, redimensionnement), éditeur d'événements, test de jeu intégré avec validation en continu, import/export JSON du projet
- Projet de démonstration éditable et scénarisé : `games/demo/`
- CI GitHub Actions : typecheck + tests + build à chaque push
- Tests : `npm test`

```bash
npm install
npm run dev        # runtime : jeu de démo sur /, éditeur sur /editor.html
npm test           # tests unitaires
npm run typecheck  # vérification TypeScript
npm run build      # build de production (runtime + éditeur)
```

## Feuille de route

Voir [docs/ROADMAP.md](docs/ROADMAP.md).

## Cadre juridique

Projet *clean room* : ce dépôt ne contient et ne contiendra jamais de code, d'assets, de nom ou d'élément de marque provenant de SRPG Studio, de SapphireSoft, de Nintendo ou d'Intelligent Systems. Les mécaniques de jeu ne sont pas protégées par le droit d'auteur (précédent Tear Ring Saga, 2001) ; tout ce qui est expression (assets, noms, UI) est créé original ou sous licence libre. Le projet n'est affilié à aucun éditeur. Les dépôts étudiés (LT-Maker, MIT ; OpenTacticsEngine, GPL-3.0) n'ont fourni que des enseignements d'architecture via leur documentation publique — aucun code GPL n'est copié.

## Licence

MIT — voir [LICENSE](LICENSE).
