# Politique d'assets

> English version: [en/ASSETS.md](en/ASSETS.md)

## Rendu par défaut sans assets

Le runtime et l'éditeur de TacticsForge n'embarquent **aucun fichier image, son ou police** : tout le rendu est procédural (canvas 2D) et piloté par les données du projet.

- Terrains : couleur hexadécimale par terrain (`terrain[].color`)
- Unités : couleur par classe (`classes[].color`), sinon couleur par camp (bleu joueur, rouge ennemi)
- Symboles : initiale du nom de classe dessinée dans le cercle de l'unité

C'est ce qui rend l'export autonome possible en un seul dossier statique sans dépendance d'assets.

## Règles pour les assets d'un projet

- Tout asset embarqué dans ce dépôt ou dans les modèles de projet doit être **CC0** (domaine public) ou créé pour le projet avec licence compatible MIT.
- Les projets créés par les utilisateurs peuvent référencer leurs propres assets ; TacticsForge ne les redistribue pas.
- **Aucun asset provenant de SRPG Studio, de jeux commerciaux ou de tout contenu propriétaire n'est accepté** dans ce dépôt, conformément à la méthode clean-room documentée dans le README.

## Référentiel de production (assets générés par IA)

Stratégie validée : assets générés par IA à partir de **figures historiques du domaine public** (guerre de Cent Ans), en évitant toute reprise d'une représentation existante protégée (personnages de jeux/films, arrangements musicaux modernes). Génération via modèles à poids ouverts — localement ou via Google Colab gratuit (T4 16 Go) : Stable Diffusion 1.5/SDXL + LoRA pixel art pour les images, Stable Audio Open pour les SFX, ACE-Step pour les musiques. Traçabilité : modèle, version, prompt et seed consignés par asset dans `assets/CREDITS.md` du projet.

### Sprites — PNG-32 (alpha), générés en 512 px puis réduits en nearest-neighbor

| Cible | Chemin | Taille | Contenu | Priorité |
| --- | --- | --- | --- | --- |
| Terrains | `assets/sprites/terrain/<id>.png` | 44×44 | plain, forest, mountain, water — **sans couture**, eau : 2-3 variantes pour animation future | Moyenne |
| Unités | `assets/sprites/classes/<id>.png` | 44×44 | knight, paladin, archer, brigand — **transparence obligatoire**, silhouette lisible, 3-4 couleurs, ~36 px utiles centrés, même seed/palette pour les 4 | **Haute** |
| Portraits | `assets/sprites/portraits/<id>.png` | 128×128 | sir-roland, ela, brigand — bustes pour les dialogues | **Haute** |
| Objets | `assets/sprites/items/<id>.png` | 32×32 | lame-longue, arc-long, armure-cuir, potion | Basse |
| Compétences | `assets/sprites/skills/<id>.png` | 32×32 | fureur, premier-soin | Basse |
| Interface | `assets/sprites/ui/*.png` | 44×44 / 16×16 | curseur de sélection, icône d'objectif | Basse |

### Effets sonores — OGG Vorbis (q≈5) ou WAV 16 bits, 44,1 kHz, normalisés à −6 dBFS

| Fichier | Durée | Description | Priorité |
| --- | --- | --- | --- |
| `assets/sfx/select.ogg` | < 0,3 s | Blip de sélection d'unité | **Haute** |
| `assets/sfx/move.ogg` | < 0,4 s | Confirmation de déplacement | **Haute** |
| `assets/sfx/attack-melee.ogg` | 0,5-1 s | Choc d'armes | **Haute** |
| `assets/sfx/attack-bow.ogg` | 0,5-1 s | Décoche + impact de flèche | **Haute** |
| `assets/sfx/death.ogg` | 1-1,5 s | Chute d'unité | **Haute** |
| `assets/sfx/heal.ogg` | ~1 s | Carillon de soin | Moyenne |
| `assets/sfx/item.ogg` | < 1 s | Fiole / boisson | Moyenne |
| `assets/sfx/promote.ogg` | 1,5-2 s | Montée lumineuse de promotion | Moyenne |
| `assets/sfx/turn-start.ogg` | < 1 s | Corne/tambour de début de tour | Moyenne |
| `assets/sfx/cancel.ogg` | < 0,3 s | Annulation | Basse |

### Musiques — OGG Vorbis (q≈4-6), stéréo, 44,1 kHz, **bouclables sans clic** (sauf jingles)

| Fichier | Durée | Ambiance | Priorité |
| --- | --- | --- | --- |
| `assets/music/map-theme.ogg` | 90-150 s | Thème de la Vallée de Fer : cordes médiévales, tambour léger | **Haute** |
| `assets/music/victory.ogg` | 5-8 s | Fanfare courte, non bouclée | **Haute** |
| `assets/music/defeat.ogg` | 5-8 s | Phrase descendante sombre, non bouclée | **Haute** |
| `assets/music/event-theme.ogg` | 60-90 s | Variante calme pour les dialogues | Moyenne |

### MVP

**18 fichiers** pour une démo complète : 4 unités + 4 terrains + 3 portraits + 4 SFX (select, move, attack, death) + 3 musiques. Aucun asset n'est requis pour qu'un projet charge : le rendu procédural et le silence restent les fallbacks tant que les champs d'assets ne sont pas déclarés dans `game.json`.

### Pack par défaut intégré (implémenté)

La démo embarque un **pack CC0** (Kenney Asset Pack 1 — tuiles de terrain + effets sonores + jingles) directement dans le dépôt, sous `games/demo/assets/`. Concrètement :

- compiler le jeu suffit : `npm run build` (démo servie par Vite) et `npm run build:game` (export autonome) copient le dossier `assets/` du projet — le jeu livré affiche des tuiles dessinées et joue des sons **sans aucune manipulation** ;
- l'import de ressources (onglet **Assets** de l'éditeur) sert ensuite à **enrichir** : remplacer une tuile ou un son, ajouter les sprites de classes, portraits et icônes générés par IA ;
- les sprites de classes, portraits et icônes ne sont pas encore fournis : le rendu procédural (couleurs, initiales) et le silence restent les replis pour ces catégories ;
- traçabilité : [games/demo/assets/CREDITS.md](../games/demo/assets/CREDITS.md) (source Kenney, licence CC0, fichier source par asset ; licence complète dans `KENNEY-LICENSE.txt`).

### Intégration dans le moteur (implémentée)

- `classes[].sprite` / `classes[].portrait` / `terrain[].sprite` : chemins relatifs au dossier du projet, éditables dans l'onglet **Assets** de l'éditeur.
- `game.json` → `sounds` : sons joués aux bons moments (sélection, déplacement, attaque mêlée ou à distance selon la portée de la classe, mort, début de tour, victoire/défaite).
- `maps/<id>.json` → `music` : musique de carte en boucle (démarrage différé au premier clic si le navigateur bloque l'autoplay).
- `message`/`choice` → `speaker` : affiche le portrait de la classe de l'unité qui parle dans les dialogues.
- L'export autonome (`npm run build:game`) copie le dossier `assets/` du projet dans le build.
- Prompts de génération de la démo : [games/demo/assets/PROMPTS.md](../games/demo/assets/PROMPTS.md).
