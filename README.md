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
- **Web editor, opened by default** (home page): database (terrains, classes, items, skills), map editor, event editor, plugins, built-in play-testing with continuous validation, JSON project import/export, and a **Demo** tab playing the bundled demo campaign
- Editable, scripted demo project: `games/demo/`
- Second example game with promotion, skill and multi-chapter campaign: `games/example/`
- CI (GitHub Actions): typecheck + tests + build on every push
- Tests: `npm test`

```bash
npm install
npm run dev        # editor on / (default page), demo game on /game.html
npm test           # unit tests
npm run typecheck  # TypeScript check
npm run build      # production build (runtime + editor)
npm run build:game # standalone export of a project (default: games/demo)
```

### Downloads — release content

Every release ships the following files (table updated with each release; current version: **v0.7.0**). Each desktop file contains the **complete application**: the editor opens by default (home page) and the demo campaign is playable from the editor's **Demo** tab.

| File | Platform | What it is and when to use it |
| --- | --- | --- |
| `TacticsForge_0.7.0_x64-setup.exe` | Windows 64-bit | NSIS installer: installs the app with a Start-menu shortcut and an uninstaller. Recommended for personal use. |
| `TacticsForge_0.7.0_x64_en-US.msi` | Windows 64-bit | MSI package: silent install and deployment through group policies (GPO/Intune). Same application as the NSIS installer, different packaging standard. |
| `TacticsForge_0.7.0_amd64.deb` | Linux x86-64 | Debian package: `sudo apt install ./<file>.deb` (Debian, Ubuntu, Mint and derivatives). |
| `TacticsForge_0.7.0_amd64.AppImage` | Linux x86-64 | Self-contained portable app: make it executable and run it, nothing is installed (requires FUSE). Works on any distribution. |
| `TacticsForge-0.7.0-1.x86_64.rpm` | Linux x86-64 | RPM package: `sudo dnf install <file>.rpm` (Fedora, RHEL, openSUSE). |
| `TacticsForge_0.7.0_universal.dmg` | macOS (Intel + Apple Silicon) | Disk image: drag the app into Applications. The "universal" build runs natively on both CPU architectures. Unsigned: right-click → Open on first launch (Gatekeeper). |
| `TacticsForge_universal.app.tar.gz` | macOS | Raw `.app` archive: same content as the `.dmg`, in the format consumed by auto-update tools; can also be extracted manually. |
| `tacticsforge-v0.7.0-demo.zip` | Any (web) | Standalone web build: unzip and open `index.html` in a browser, nothing to install. The editor opens by default; the demo lives in the "Demo" tab. |

All files for a given platform contain the same complete application — several packaging formats are provided on purpose to cover every use case (personal install, enterprise deployment, portable use).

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
- **Éditeur web ouvert par défaut** (page d'accueil) : base de données (terrains, classes, objets, compétences), éditeur de cartes, éditeur d'événements, plugins, test de jeu intégré avec validation en continu, import/export JSON du projet, et un onglet **Démo** qui joue la campagne de démonstration intégrée
- Projet de démonstration éditable et scénarisé : `games/demo/`
- Second jeu d'exemple avec promotion, compétence et campagne multi-chapitres : `games/example/`
- CI GitHub Actions : typecheck + tests + build à chaque push
- Tests : `npm test`

```bash
npm install
npm run dev        # éditeur sur / (page par défaut), jeu de démo sur /game.html
npm test           # tests unitaires
npm run typecheck  # vérification TypeScript
npm run build      # build de production (runtime + éditeur)
npm run build:game # export autonome d'un projet (défaut : games/demo)
```

### Téléchargements — contenu de la release

Chaque release livre les fichiers suivants (tableau mis à jour à chaque release ; version actuelle : **v0.7.0**). Chaque fichier desktop contient **l'application complète** : l'éditeur s'ouvre par défaut (page d'accueil) et la campagne de démonstration est jouable depuis l'onglet **Démo** de l'éditeur.

| Fichier | Plateforme | Contenu et cas d'usage |
| --- | --- | --- |
| `TacticsForge_0.7.0_x64-setup.exe` | Windows 64 bits | Installateur NSIS : installe l'application avec un raccourci dans le menu Démarrer et un désinstalleur. Format recommandé pour un usage personnel. |
| `TacticsForge_0.7.0_x64_en-US.msi` | Windows 64 bits | Paquet MSI : installation silencieuse et déploiement par stratégie de groupe (GPO/Intune). Même application que l'installateur NSIS, standard d'empaquetage différent. |
| `TacticsForge_0.7.0_amd64.deb` | Linux x86-64 | Paquet Debian : `sudo apt install ./<fichier>.deb` (Debian, Ubuntu, Mint et dérivés). |
| `TacticsForge_0.7.0_amd64.AppImage` | Linux x86-64 | Application portable autonome : rendre le fichier exécutable puis le lancer, rien n'est installé (nécessite FUSE). Fonctionne sur toutes les distributions. |
| `TacticsForge-0.7.0-1.x86_64.rpm` | Linux x86-64 | Paquet RPM : `sudo dnf install <fichier>.rpm` (Fedora, RHEL, openSUSE). |
| `TacticsForge_0.7.0_universal.dmg` | macOS (Intel + Apple Silicon) | Image disque : glisser l'application dans Applications. Le build « universal » tourne nativement sur les deux architectures. Non signé : clic droit → Ouvrir au premier lancement (Gatekeeper). |
| `TacticsForge_universal.app.tar.gz` | macOS | Archive brute de l'application (`.app`) : même contenu que le `.dmg`, dans le format consommé par les outils de mise à jour automatique ; extraction manuelle possible. |
| `tacticsforge-v0.7.0-demo.zip` | Toutes (web) | Build web autonome : dézipper et ouvrir `index.html` dans un navigateur, rien à installer. L'éditeur s'ouvre par défaut ; la démo est dans l'onglet « Démo ». |

Tous les fichiers d'une même plateforme contiennent la même application complète — plusieurs formats d'empaquetage sont fournis volontairement pour couvrir tous les cas d'usage (installation personnelle, déploiement en entreprise, usage portable).

### Feuille de route

Voir [docs/ROADMAP.md](docs/ROADMAP.md).

### Historique des décisions

Le journal de bord de la conversation fondatrice (cadre juridique, audit, choix d'architecture, phases) : [docs/JOURNAL.md](docs/JOURNAL.md).

### Cadre juridique

Projet *clean room* : ce dépôt ne contient et ne contiendra jamais de code, d'assets, de nom ou d'élément de marque provenant de SRPG Studio, de SapphireSoft, de Nintendo ou d'Intelligent Systems. Les mécaniques de jeu ne sont pas protégées par le droit d'auteur (précédent Tear Ring Saga, 2001) ; tout ce qui est expression (assets, noms, UI) est créé original ou sous licence libre. Le projet n'est affilié à aucun éditeur. Les dépôts étudiés (LT-Maker, MIT ; OpenTacticsEngine, GPL-3.0) n'ont fourni que des enseignements d'architecture via leur documentation publique — aucun code GPL n'est copié.

### Licence

MIT — voir [LICENSE](LICENSE).
