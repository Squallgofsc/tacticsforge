# TacticsForge

*Version française ci-dessous — English version below.*

---

## English

A free, open-source turn-based tactical RPG maker, functionally inspired by SRPG Studio — containing no code, assets or trademarks from any proprietary software.

### Vision

An editor + a cross-platform runtime (web-first) for creating Fire Emblem-style SRPGs:

- **Editor**: database (units, classes, items, skills), map editor, event editor
- **Runtime**: plays projects, player/enemy phases, AI, saves
- **Project format**: a human-readable, git-friendly folder of JSON files, strict validation with helpful error messages
- **Differentiators**: cross-platform where SRPG Studio is Windows-only, an open format where it uses an opaque archive

### Current status (phases 2–6 complete)

- Project format v0 specification: [docs/en/PROJECT_FORMAT.md](docs/en/PROJECT_FORMAT.md)
- TypeScript core: strict validation, movement range (BFS), combat, phase engine
- **Event system**: triggers (map start, turn start, tile visit, unit death), commands (dialogue, choices, variables, conditions, objective, promotion, items, victory/defeat), persistent variables
- **Items, skills, promotion**: weapons/armor/consumables with uses, once-per-battle skills, class promotion chains
- **JavaScript plugin API**: [docs/en/PLUGIN_API.md](docs/en/PLUGIN_API.md)
- **AI-assisted editing MCP server**: [docs/en/MCP.md](docs/en/MCP.md)
- **Desktop (Tauri) and PWA**: releases carry unsigned binaries for Windows (.exe/.msi), Linux (.deb/.AppImage/.rpm) and macOS (.app/.dmg universal) — [docs/en/DESKTOP.md](docs/en/DESKTOP.md)
- **Save/load**: Save/Load buttons in the runtime (validated JSON file with unit states, turn, phase and event variables)
- **Standalone game export**: `npm run build:game -- games/demo` produces a playable static folder (`dist-game/`)
- **Bilingual UI (FR/EN)** with a toolbar toggle and per-game string overrides (`strings` in `game.json`)
- **Multilingual game content**: 1 to 5 languages per game (`languages` in `game.json`), inline-translatable narration and database texts, browser language detection, fallback to the default language, automatic translation in the editor ([docs/en/PROJECT_FORMAT.md](docs/en/PROJECT_FORMAT.md))
- **Title screen / main menu**: new game or continue from the autosave, with an optional **fog of war** toggle
- **Pre-v1.0 additions**: turn-based reinforcements, extended victory/lose conditions (survive/defend/escape, unitDead/turnsOver), conditional events with per-command `when`, neutral NPC units, battle prep screen with **shop** and campaign points, battle result screen, screen shake, attack animation types, per-unit XP tuning, **gamepad** + keyboard support, non-linear chapters (`goToChapter`), end credits
- Procedural rendering with no assets required + a CC0 pack bundled in the demo (Kenney tiles, sounds, jingles: [games/demo/assets/CREDITS.md](games/demo/assets/CREDITS.md) and [docs/en/ASSETS.md](docs/en/ASSETS.md))
- **Web editor** (`editor.html`): database (terrains, classes, items, skills), map editor, event editor, plugins, built-in play-testing with continuous validation, JSON project import/export
- Editable, scripted demo project: `games/demo/`
- Second example game with promotion, skill and multi-chapter campaign: `games/example/`
- CI (GitHub Actions): typecheck + tests + build on every push
- Tests: `npm test`

```bash
npm install
npm run dev        # runtime: demo game on /, editor on /editor.html
npm test           # unit tests
npm run typecheck  # TypeScript check
npm run build      # production build (runtime + editor)
npm run build:game # standalone export of a project (default: games/demo)
```

### Downloads — release content

Every release ships the following files (table updated with each release; current version: **v0.7.0**). Each desktop build embeds **both the game runtime and the editor** — open the editor from the running game with the **Editor** toolbar button.

| File | Platform | Description |
| --- | --- | --- |
| `TacticsForge_0.7.0_x64-setup.exe` | Windows | NSIS installer (recommended) |
| `TacticsForge_0.7.0_x64_en-US.msi` | Windows | MSI installer (enterprise deployment) |
| `TacticsForge_0.7.0_amd64.deb` | Linux | Debian/Ubuntu package |
| `TacticsForge_0.7.0_amd64.AppImage` | Linux | Portable application, no installation |
| `TacticsForge-0.7.0-1.x86_64.rpm` | Linux | Fedora/RHEL/openSUSE package |
| `TacticsForge_0.7.0_universal.dmg` | macOS | Disk image, Intel + Apple Silicon |
| `TacticsForge_universal.app.tar.gz` | macOS | Raw application archive (advanced use, updater) |
| `tacticsforge-v0.7.0-demo.zip` | Any | Standalone web build: unzip, open `index.html` in a browser |

One file is enough per platform: **Windows → `.exe`**, **Linux → `.AppImage`** (or the package matching your distribution), **macOS → `.dmg`**. The other files are alternative packaging formats for the same application.

### Roadmap

See [docs/en/ROADMAP.md](docs/en/ROADMAP.md).

### Decision log

The founding conversation's decision journal (legal framework, audit, architecture choices, phases): [docs/en/JOURNAL.md](docs/en/JOURNAL.md).

### Legal framework

This is a *clean room* project: this repository does not and will never contain code, assets, names or branding elements from SRPG Studio, SapphireSoft, Nintendo or Intelligent Systems. Game mechanics are not protected by copyright (Tear Ring Saga precedent, 2001); everything that is expression (assets, names, UI) is created original or under free licenses. The project is not affiliated with any publisher. The repositories studied (LT-Maker, MIT; OpenTacticsEngine, GPL-3.0) only provided architecture lessons through their public documentation — no GPL code is copied.

### License

MIT — see [LICENSE](LICENSE).

---

## Français

Forge de RPG tactiques au tour par tour, open source, inspirée fonctionnellement de SRPG Studio — sans aucun code, asset ou marque d'aucun logiciel propriétaire.

### Vision

Un éditeur + un runtime multiplateforme (web-first) pour créer des SRPG à la Fire Emblem :

- **Éditeur** : base de données (unités, classes, objets, compétences), éditeur de cartes, éditeur d'événements
- **Runtime** : joue les projets, phase joueur / phase ennemie, IA, sauvegarde
- **Format de projet** : dossier JSON lisible et versionnable dans git, validation stricte avec messages d'erreur pédagogiques
- **Différenciation** : multiplateforme là où SRPG Studio est Windows-only, format ouvert là où il utilise une archive opaque

### État actuel (phases 2 à 6 terminées)

- Spécification du format de projet v0 : [docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md)
- Noyau TypeScript : validation stricte, portée de déplacement (BFS), combat, moteur de phases
- **Système d'événements** : déclencheurs (début de carte, début de tour, visite de case, mort d'unité), commandes (dialogue, choix, variables, conditions, objectif, promotion, objets, victoire/défaite), variables persistantes
- **Objets, compétences, promotion** : armes/armures/consommables avec usages, compétences une fois par bataille, classes évoluées
- **API de plugins JavaScript** : [docs/PLUGIN_API.md](docs/PLUGIN_API.md)
- **Serveur MCP d'édition assistée par IA** : [docs/MCP.md](docs/MCP.md)
- **Desktop (Tauri) et PWA** : les releases embarquent des binaires non signés pour Windows (.exe/.msi), Linux (.deb/.AppImage/.rpm) et macOS (.app/.dmg universel) — [docs/DESKTOP.md](docs/DESKTOP.md)
- **Sauvegarde/chargement** : boutons Sauvegarder/Charger dans le runtime (fichier JSON validé : état des unités, tour, phase, variables d'événements)
- **Export de jeu autonome** : `npm run build:game -- games/demo` génère un dossier statique jouable (`dist-game/`)
- **Interface bilingue (FR/EN)** avec bouton de bascule et chaînes surchargeables par jeu (`strings` dans `game.json`)
- **Contenus multilingues** : 1 à 5 langues par jeu (`languages` dans `game.json`), textes de narration et de base de données traduisibles inline, détection de la langue du navigateur, repli sur la langue par défaut, traduction automatique dans l'éditeur ([docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md))
- **Écran de titre / menu principal** : nouvelle partie ou reprise de la sauvegarde, avec option **brouillard de guerre** activable
- **Ajouts pré-v1.0** : renforts tour par tour, conditions de victoire/défaite étendues (survive/defend/escape, unitDead/turnsOver), événements conditionnels avec `when` par commande, unités NPC neutres, écran de préparation avec **boutique** et points de campagne, écran de résultat de bataille, tremblement d'écran, types d'animation d'attaque, XP paramétrable par unité, support **manette** + clavier, chapitres non linéaires (`goToChapter`), générique de fin
- Rendu procédural sans assets requis + pack CC0 embarqué dans la démo (tuiles Kenney, sons, jingles : [games/demo/assets/CREDITS.md](games/demo/assets/CREDITS.md) et [docs/ASSETS.md](docs/ASSETS.md))
- **Éditeur web** (`editor.html`) : base de données (terrains, classes, objets, compétences), éditeur de cartes, éditeur d'événements, plugins, test de jeu intégré avec validation en continu, import/export JSON du projet
- Projet de démonstration éditable et scénarisé : `games/demo/`
- Second jeu d'exemple avec promotion, compétence et campagne multi-chapitres : `games/example/`
- CI GitHub Actions : typecheck + tests + build à chaque push
- Tests : `npm test`

```bash
npm install
npm run dev        # runtime : jeu de démo sur /, éditeur sur /editor.html
npm test           # tests unitaires
npm run typecheck  # vérification TypeScript
npm run build      # build de production (runtime + éditeur)
npm run build:game # export autonome d'un projet (défaut : games/demo)
```

### Téléchargements — contenu de la release

Chaque release livre les fichiers suivants (tableau mis à jour à chaque release ; version actuelle : **v0.7.0**). Chaque build desktop embarque **le jeu et l'éditeur** — ouvrez l'éditeur depuis le jeu en cours avec le bouton **Éditeur** de la barre d'outils.

| Fichier | Plateforme | Description |
| --- | --- | --- |
| `TacticsForge_0.7.0_x64-setup.exe` | Windows | Installateur NSIS (recommandé) |
| `TacticsForge_0.7.0_x64_en-US.msi` | Windows | Installateur MSI (déploiement d'entreprise) |
| `TacticsForge_0.7.0_amd64.deb` | Linux | Paquet Debian/Ubuntu |
| `TacticsForge_0.7.0_amd64.AppImage` | Linux | Application portable, sans installation |
| `TacticsForge-0.7.0-1.x86_64.rpm` | Linux | Paquet Fedora/RHEL/openSUSE |
| `TacticsForge_0.7.0_universal.dmg` | macOS | Image disque, Intel + Apple Silicon |
| `TacticsForge_universal.app.tar.gz` | macOS | Archive brute de l'application (usage avancé, mise à jour) |
| `tacticsforge-v0.7.0-demo.zip` | Toutes | Build web autonome : dézipper, ouvrir `index.html` dans un navigateur |

Un seul fichier suffit par plateforme : **Windows → `.exe`**, **Linux → `.AppImage`** (ou le paquet correspondant à votre distribution), **macOS → `.dmg`**. Les autres fichiers sont des formats d'empaquetage alternatifs de la même application.

### Feuille de route

Voir [docs/ROADMAP.md](docs/ROADMAP.md).

### Historique des décisions

Le journal de bord de la conversation fondatrice (cadre juridique, audit, choix d'architecture, phases) : [docs/JOURNAL.md](docs/JOURNAL.md).

### Cadre juridique

Projet *clean room* : ce dépôt ne contient et ne contiendra jamais de code, d'assets, de nom ou d'élément de marque provenant de SRPG Studio, de SapphireSoft, de Nintendo ou d'Intelligent Systems. Les mécaniques de jeu ne sont pas protégées par le droit d'auteur (précédent Tear Ring Saga, 2001) ; tout ce qui est expression (assets, noms, UI) est créé original ou sous licence libre. Le projet n'est affilié à aucun éditeur. Les dépôts étudiés (LT-Maker, MIT ; OpenTacticsEngine, GPL-3.0) n'ont fourni que des enseignements d'architecture via leur documentation publique — aucun code GPL n'est copié.

### Licence

MIT — voir [LICENSE](LICENSE).
