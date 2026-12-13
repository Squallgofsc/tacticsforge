# Journal de bord — conversation fondatrice

> English version: [en/JOURNAL.md](en/JOURNAL.md)

Historique des décisions prises avec Squallgofsc entre la première question juridique et le plan de production d'assets. Chaque entrée résume l'échange et la décision retenue ; ce document sert de preuve de la méthode clean-room (les choix de conception sont motivés ici, jamais copiés d'aucun produit).

## 1. Cadre juridique d'un clone open source

**Question** : peut-on créer un clone open source d'un jeu ou d'un programme sans reprendre une seule ligne de son code ?

**Réponses retenues** :
- Le droit d'auteur protège le **code** et les **assets**, pas les **mécaniques de jeu** (précédent : *Nintendo v. Kaga*, Tear Ring Saga, 2001 — des mécaniques similaires à Fire Emblem ont été jugées non contrefaisantes).
- Limites : pas de marques déposées, pas de noms/despins copiés, pas de décompilation, pas de contournement de protection (chiffrement, DRM).
- Méthode : **clean-room** — étudier le produit via sa documentation publique et des matériaux licites, puis réécrire depuis zéro.

## 2. Étude de SRPG Studio

Recherche faite exclusivement depuis des sources publiques (site officiel, documentation, presse) :
- SRPG Studio : outil japonais de création de RPG tactiques (SapphireSoft, avril 2015, Windows, ~25 $), système de plugins JavaScript, projets `.srpgs` et archives de données `.dts` chiffrées. Utilisé par Shouzou Kaga (créateur de Fire Emblem) pour Vestaria Saga.
- EULA : interdiction explicite de réutiliser le runtime ou les assets dans un autre moteur — d'où l'obligation de tout réécrire.

## 3. Audit de deux projets existants

| Projet | Licence | Enseignements |
| --- | --- | --- |
| LT-Maker (onehundredpercent/Eternia) | MIT | format projet en dossier JSON (`.ltproj`), système d'événements riche, ~123k lignes Python |
| OpenTacticsEngine (legobutts/LegoMakerSix) | GPL-3.0 | validation JSON stricte avec erreurs pédagogiques, éditeurs web+Qt, serveur MCP, ~274k lignes |

**Décision** : s'inspirer des idées (documentées ici), ne copier **aucun code** des deux projets.

## 4. Scénarios d'implémentation

Trois scénarios chiffrés puis comparés :
- **A. Fork d'un projet existant** : rapide mais hérite d'une dette et d'une identité technique existante.
- **B. Clone clean-room de zéro** : autonomie totale, coûteux au démarrage.
- **C. Hybride A+B** : étudier les projets existants comme références, coder TacticsForge de zéro.

**Choix final : hybride A+B.**

## 5. Architecture et différenciation

- **TypeScript strict + Vite, web-first** (différenciation : SRPG Studio est Windows-only), aucune dépendance runtime, licence MIT.
- **Format de projet = dossier JSON lisible et versionnable dans git** (opposé de l'archive opaque et chiffrée `.dts`), validation stricte avec erreurs pédagogiques et suggestions « did you mean ».
- Séparation stricte : `core` (logique pure, sans DOM) ← `render` ← applications ; le même `core` servira un futur validateur CLI et serveur MCP.

## 6. Mise en place du dépôt et des phases

- Dépôt : `Squallgofsc/tacticsforge`. Obstacles résolus ensemble : 403 sur push (token), branche par défaut (orphelin `main` créé puis rebase de la branche de travail, réglage finalisé manuellement par Squallgofsc via Settings), remplacement de l'installation d'application GitHub par l'accès `gh` CLI.
- Livraisons successives sur la PR #1 :
  - **Phase 2** : noyau (validation, grille BFS, combat, moteur de phases, rendu canvas, démo « La Vallée de Fer »).
  - **CI** : GitHub Actions (typecheck + tests + build), puis passage `checkout@v5`/`setup-node@v5` (fin de l'avertissement Node 20).
  - **Phase 3** : éditeur web minimal (terrains, classes, peinture de cartes, test intégré, validation continue, export JSON).
  - **Phase 4** : événements et narration (déclencheurs, commandes, variables, conditions, boîtes de dialogue, éditeur d'événements, import de projet).
  - **Phase 5** : objets/armures/consommables avec usages, compétences, promotion de classes, API de plugins JavaScript, export de jeu autonome (`npm run build:game`), couleurs de classes data-driven.

## 7. Stratégie d'assets générés par IA

**Question** : créer sprites et sons par IA en s'appuyant sur des figures historiques (rois et chevaliers de la guerre de Cent Ans) pour éviter les problèmes de droit d'auteur.

**Conclusions retenues** :
- Faisable : les personnages historiques et les sources visuelles d'époque sont dans le domaine public ; ne jamais copier une **représentation** protégée (design d'un jeu, arrangement musical moderne).
- Outils : modèles à poids ouverts (Stable Diffusion + LoRA pixel art, Stable Audio Open, ACE-Step) — localement ou via Google Colab gratuit (T4 16 Go, modèles et sorties persistés sur Drive, seeds consignés).
- Le référentiel de production complet (liste, formats, tailles, priorités, MVP à 18 fichiers) est dans [docs/ASSETS.md](ASSETS.md).
- Reste à implémenter : l'import de ressources dans le moteur/éditeur (dernière brique de la phase 5).

## Suivi des phases

Voir [docs/ROADMAP.md](ROADMAP.md) pour l'état courant.
