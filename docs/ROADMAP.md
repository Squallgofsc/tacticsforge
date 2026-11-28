# Feuille de route

Estimations pour un développement avec assistance IA (itérations de ce type de session) ; en solo classique, multiplier par 4 à 5.

## Phase 2 — Noyau (en cours)
- [x] Spécification du format de projet v0
- [x] Chargement et validation stricte avec erreurs pédagogiques
- [x] Grille : portée de déplacement BFS, coûts de terrain, occupation
- [x] Combat : dégâts, bonus défensif de terrain, riposte
- [x] Moteur : phases joueur/ennemie, sélection, déplacement, attaque, IA basique, conditions de victoire
- [x] Rendu canvas sans assets + démo jouable
- [ ] Sauvegarde/chargement de partie (sérialisation de l'état)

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

## Phase 5 — Écosystème
- [ ] Objets, compétences, équipement, promotion de classes
- [ ] API de plugins JavaScript (compatible dans l'esprit avec l'écosystème SRPG Studio, écrite depuis la documentation publique)
- [ ] Export de jeu autonome (build statique du runtime + projet)
- [ ] Assets libres par défaut (CC0) et import de ressources

## Phase 6 — Différenciation
- [ ] Pack multiplateforme (Tauri desktop, PWA mobile)
- [ ] Serveur MCP d'édition assistée par IA (leçon d'OpenTacticsEngine, à réimplémenter proprement)
