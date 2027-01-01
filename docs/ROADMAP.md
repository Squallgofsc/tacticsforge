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

## Phase 7 — Game feel et compléments (terminé)
- [x] IA ennemie enrichie : scoring des positions atteignables (dégâts infligés, mise à mort, riposte subie, terrain défensif), ciblage des unités affaiblies, approche du joueur le plus proche
- [x] Animations : interpolation des déplacements et flash d'impact côté rendu, jouées par le runtime et l'éditeur
- [x] Premier équilibrage de la démo (brigand plus menaçant, archer moins fragile)
- [x] Sauvegarde/chargement de partie : boutons Sauvegarder/Charger dans le runtime, fichier JSON validé (état des unités, tour, phase, variables et événements déjà joués)
- [x] Portraits des classes de la démo (créations originales, palette Tiny Dungeon) affichés dans les dialogues
- [x] Icônes d'objets et de compétences : champ `icon` dans le format, édition dans l'éditeur, icônes de la démo créées en pixel art original
- [x] Repères visuels : cibles attaquables surlignées en rouge à la sélection, canvas adapté à la fenêtre, export autonome single-file (assets embarqués, anti-freeze, anti-fantômes)
- [x] Release v0.1.0 publiée avec la démo en pièce jointe, workflow de release automatisé

## Phase 8 — Progression : expérience, niveaux et menu de jeu (livré — v0.2)
- [x] Système d'expérience : XP gagnée en combat (dégâts infligés, bonus de mise à mort), seuil de montée de niveau
- [x] Montée de niveau : gains de statistiques par taux de croissance de classe (`growth` dans le format), plafond de niveau avant promotion (10)
- [x] Menu de jeu SRPG-like : après sélection et déplacement d'une unité, menu Attaque / Objets / Compétence / Attendre / Annuler
- [x] Fenêtres d'information : inventaire de l'unité (utilisation des objets), fiche de stats (niveau, XP, portrait)
- [x] Utilisation des compétences en jeu avec confirmation
- [x] Sauvegarde : niveau, XP et bonus inclus dans le fichier de sauvegarde ; option auto (défaut) / manuelle avec reprise de partie
- [x] Équilibrage de la démo autour du nouveau système (taux de croissance des 4 classes)

## Phase 9 — Campagnes multi-chapitres (v0.3)
- [x] Fin de carte : condition de victoire par carte (`rout` par défaut ou `boss`) + commande d'événement « chapitre suivant »
- [x] Transitions : écran de titre de chapitre, enchaînement automatique des cartes dans le runtime
- [x] Report des unités : les survivants (HP, objets, XP, promotion) passent au chapitre suivant, les morts restent morts
- [x] Sauvegarde persistante entre chapitres
- [x] Démonstration : extension de la démo en 2 chapitres (boss avec condition de victoire dédiée)

## Phase 10 — Éditeur visuel et confort (v0.4)
- [x] Éditeur d'événements visuel : palette de commandes, formulaires guidés par type, constructeur de conditions, réordonnancement — mode JSON conservé en secours
- [x] Prévisualisation des assets dans l'éditeur (sprites, portraits, icônes, tuiles)
- [x] Gestion multi-cartes : créer / supprimer des cartes, ordre des chapitres, mode campagne activable
- [x] Confort : annuler/rétablir global (Ctrl+Z / Ctrl+Y), export rapide (Ctrl+S)
- [x] Écran de victoire de campagne avec statistiques et jingle dédié
- [x] Correctif : le titre de chapitre ne s'affiche plus en doublon à la transition

## Phase 11 — Internationalisation et tutoriel (v0.5)
- [x] i18n de l'interface de jeu : français et anglais, détection du navigateur, bouton de bascule, chaînes surchargeables par le créateur (`strings` dans `game.json`)
- [x] Correctif : le message « Cliquez une unité bleue » remplacé par une formulation adaptée aux sprites
- [x] Tutoriel pas-à-pas bilingue : « créer son premier jeu en 30 minutes »
- [x] Second jeu d'exemple illustrant les mécaniques avancées (compétences, promotion, multi-chapitres, surcharge de chaînes)

## Ajouts pré-v1.0 (intégrés)
- [x] Écran de titre / menu principal : nouvelle partie, reprise de la sauvegarde automatique
- [x] Brouillard de guerre : option activable/désactivable avant le début de la partie, mémorisée par jeu ; la vision suit le déplacement et la portée des unités alliées

## Phase 11.5 — Ajouts pré-v1.0 inspirés du rapport SRPG Studio (v0.6)
- [x] Renforts : unités qui apparaissent au tour indiqué (`reinforcements` + `turn`) ou via la commande `spawn`
- [x] Conditions de défaite multiples : `unitDead` et `turnsOver` en plus de la règle standard
- [x] Conditions de victoire étendues : `survive`, `defend`, `escape` en plus de `rout` et `boss`
- [x] Pages d'événement conditionnelles : tableau `conditions` par événement (variable, unitDead, unitAlive, tour)
- [x] Conditions par commande : tableau `when` sur toute commande d'événement
- [x] Unités NPC neutres : ni contrôlées ni ciblées par l'IA, non attaquables par le joueur, portraits seuls dans les dialogues
- [x] Écran de préparation de bataille : déploiement et boutique avant les cartes qui l'activent
- [x] Points de clear et boutique : monnaie de campagne (`startPoints`, `clearPoints`, achat d'objets en préparation)
- [x] Écran de résultat de bataille (Map Clear) : points gagnés et XP par unité après chaque carte
- [x] Tremblement d'écran : commande `shake` (durée et amplitude)
- [x] Sauvegarde verrouillée hors phase de jeu (alerte au lieu d'un état incohérent)
- [x] Types d'animation d'attaque : `slash`, `shot` (projectile), `magic` (aura) sur objets et compétences
- [x] XP paramétrable par unité : `level`, `xp`, `growth` et `xpRate` au spawn
- [x] Support manette : croix directionnelle, A/B, Start ; clavier (flèches + Entrée/Échap) en complément
- [x] Campagnes non linéaires : commande `goToChapter` vers une carte nommée, avec validation des références
- [x] Générique de fin : lignes de crédits affichées sur l'écran de victoire final (`credits` dans `game.json`)
- [x] Position des messages : `top` ou `bottom` pour `message` et `choice`
- [x] Contenus multilingues : champ `languages` (1 à 5 langues par jeu), objets de traduction inline pour la narration et la base de données, détection de la langue du navigateur, bouton de cycle, repli sur la langue par défaut avec erreur console, traduction automatique via l'API Translator du navigateur dans l'éditeur ; démo et exemple bilingues fr/en

Item A11 du rapport (fusion d'unités/monture) volontairement reporté après la v1.0.

## Phase 12 — Desktop et v1.0 (livré — v0.7)
- [x] Binaires Tauri 2 compilés par CI : installateur Windows (.exe/.msi) + paquets Linux (.deb/.AppImage/.rpm) + application macOS (.app/.dmg, cible universelle Intel et Apple Silicon)
- [x] Binaires non signés : ni certificat Windows, ni notarisation macOS — Gatekeeper demandera une confirmation (clic droit → Ouvrir) au premier lancement sur macOS
- [x] Attachement automatique des binaires desktop aux releases
- [x] Vérification CI du cœur Rust (cargo check) à chaque pull request
- [ ] Campagne de tests et corrections (playtests v0.7.0 et v0.8.0 en cours)
- [ ] Release v1.0.0

## Pistes v1.x — inspirées de SRPG Studio EX (rapport comparatif 2026)

SRPG Studio EX (sortie prévue novembre 2027) confirme un principe à respecter pour toute évolution : **« ce qui fonctionnait avant doit continuer à fonctionner »** — toute extension v1.x devra rester rétro-compatible avec les jeux créés en v0.x.

### Gains rapides
- [ ] Boutiques bonus sur les cartes (achat optionnel après un combat, en complément de la boutique de préparation)
- [ ] BGM continu entre les chapitres (option par campagne : la musique ne redémarre pas à chaque carte)
- [ ] Armement restreint par terrain (champ optionnel par arme : terrains autorisés/interdits)
- [ ] Niveaux ennemis dynamiques (option de spawn : moyenne ou maximum des niveaux des unités joueurs)
- [ ] Option par carte de désactivation du passage de tour (combats importants non skippables)
- [ ] Option plein écran explicite dans l'interface (bouton + touche dédiée), documentée aussi pour les builds desktop
- [ ] Sauvegarde des logs datés (journal de debug exportable)

### Effort moyen
- [ ] Battle layout : personnalisation des écrans de combat (disposition, tailles, fonds)
- [ ] Effets d'ambiance sur les cartes : couches de rendu « fond de carte » (ciel, dégradés) et « surcouche » (météo : neige, pluie, brise), configurables par carte — équivalent des shaders backdrop/overlay d'EX
- [ ] Compétence de vol d'objet et compétence « rejouer son tour » (Encore), plus objets équivalents
- [ ] États de suivi : une unité liée suit automatiquement son leader
- [ ] Débûts post-combat : messages conditionnels après une bataille

### Long terme
- [ ] Tuiles et sprites à taille variable (48×48, haute résolution) — moteur de rendu indépendant de la taille de tuile
- [ ] Animations de mort et d'agenouillement complètes (plus de 3 frames) à la place du fondu actuel
- [ ] Hub d'assets communautaire (équivalent SRPG World) : catalogue d'assets CC0 vérifiés avec traçabilité
- [ ] Audio multilingue : pistes de voix par langue en plus du texte

Item A11 du rapport SRPG Studio (fusion d'unités/monture) reste reporté et rejoindra la file v1.x.
