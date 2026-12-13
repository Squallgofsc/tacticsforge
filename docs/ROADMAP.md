# Feuille de route

> English version: [en/ROADMAP.md](en/ROADMAP.md)

Estimations pour un développement avec assistance IA (itérations de ce type de session) ; en solo classique, multiplier par 4 à 5.

## Phase 2 — Noyau (en cours)
- [x] Spécification du format de projet v0
- [x] Chargement et validation stricte avec erreurs pédagogiques
- [x] Grille : portée de déplacement BFS, coûts de terrain, occupation
- [x] Combat : dégâts, bonus défensif de terrain, riposte
- [x] Moteur : phases joueur/ennemie, sélection, déplacement, attaque, IA basique, conditions de victoire
- [x] Rendu canvas sans assets + démo jouable
- [x] Sauvegarde/chargement de partie (livré en phase 7)

## Phase 3 — Éditeur minimal (terminé)
- [x] Éditeur de base de données (classes, terrains) en formulaires
- [x] Éditeur de cartes (peinture de terrain, placement d'unités, redimensionnement)
- [x] Test de jeu depuis l'éditeur
- [x] Validation en continu dans l'éditeur
- [ ] Import de fichiers projet (l'export existe ; l'import arrive en phase 4)

## Phase 4 — Événements et narration (terminé)
- [x] Spécification du système d'événements (déclencheurs, commandes, variables, conditions)
- [x] Dialogues, choix, objectifs de carte
- [x] Éditeur d'événements (formulaire de déclencheurs + commandes JSON, v1 graphique à venir)
- [x] Import de fichiers projet dans l'éditeur

## Phase 5 — Écosystème (terminé)
- [x] Objets (armes, armures, consommables), compétences, promotion de classes
- [x] API de plugins JavaScript (compatible dans l'esprit avec l'écosystème SRPG Studio, écrite depuis la documentation publique)
- [x] Export de jeu autonome (`npm run build:game` : build statique du runtime + projet)
- [x] Assets libres par défaut : rendu 100 % procédural piloté par les données, politique CC0 documentée
- [x] Import de ressources externes : champs `sprite`/`portrait`/`sounds`/`music` dans le format, chargement PNG/OGG dans le runtime (fallback procédural), édition des chemins dans l'onglet Assets
- [x] Pack CC0 embarqué (Kenney) : tuiles de terrain + sons + jingles livrés avec le jeu compilé, traçabilité dans `games/demo/assets/CREDITS.md` ; l'import sert à enrichir

## Phase 6 — Différenciation (terminé)
- [x] Pack multiplateforme : PWA (manifest + service worker) incluse au build ; scaffolding Tauri 2 dans `src-tauri/` ([docs/DESKTOP.md](DESKTOP.md))
- [x] Serveur MCP d'édition assistée par IA : JSON-RPC stdio zéro dépendance, 4 outils (valider / lire / écrire + revalidation) ([docs/MCP.md](MCP.md))
- [x] Assets de la démo finalisés : 4 sprites de classes Tiny Dungeon (CC0) vérifiés et retouchés, thème musical CC0, crédits complets

## Phase 7 — Game feel et compléments (en cours)
- [x] IA ennemie enrichie : scoring des positions atteignables (dégâts infligés, mise à mort, riposte subie, terrain défensif), ciblage des unités affaiblies, approche du joueur le plus proche
- [x] Animations : interpolation des déplacements et flash d'impact côté rendu, jouées par le runtime et l'éditeur
- [x] Premier équilibrage de la démo (brigand plus menaçant, archer moins fragile)
- [x] Sauvegarde/chargement de partie : boutons Sauvegarder/Charger dans le runtime, fichier JSON validé (état des unités, tour, phase, variables et événements déjà joués)
- [x] Portraits des classes de la démo (créations originales, palette Tiny Dungeon) affichés dans les dialogues
- [x] Icônes d'objets et de compétences : champ `icon` dans le format, édition dans l'éditeur, icônes de la démo créées en pixel art original
