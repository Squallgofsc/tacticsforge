# Crédits des assets du projet démo

## Pack intégré (livré avec le jeu)

Tous les fichiers listés ci-dessous sont intégrés au dépôt et livrés avec le jeu compilé (`npm run build`, `npm run build:game`). Ils proviennent du **Kenney Asset Pack 1** de Kenney (kenney.nl), sous licence **CC0 1.0 Universal** (domaine public, aucune attribution exigée — le crédit ci-dessous est fourni par courtoisie).

- Licence complète : `games/demo/assets/KENNEY-LICENSE.txt`
- Source : https://kenney.nl (pack « Kenney Asset Pack 1 », miroir GitHub `iwenzhou/kenney`)

### Sprites de terrain (`assets/sprites/terrain/`)

| Fichier | Fichier source Kenney | Description |
| --- | --- | --- |
| `plain.png` | `rpgTile039.png` | Plaine (herbe) |
| `water.png` | `rpgTile030.png` | Rivière (eau) |
| `forest.png` | `rpgTile176.png` | Forêt (arbre sur herbe) |
| `mountain.png` | `rpgTile177.png` | Montagne (rocher) |

### Effets sonores et jingles (`assets/sfx/`)

| Fichier | Fichier source Kenney | Rôle |
| --- | --- | --- |
| `select.ogg` | `UI sounds/click2.ogg` | Sélection d'une unité |
| `cancel.ogg` | `UI sounds/mouseclick1.ogg` | Annulation |
| `turnStart.ogg` | `UI sounds/rollover1.ogg` | Début de tour |
| `move.ogg` | `RPG sounds/footstep03.ogg` | Déplacement |
| `attack.ogg` | `RPG sounds/knifeSlice.ogg` | Attaque de mêlée |
| `attackBow.ogg` | `RPG sounds/cloth1.ogg` | Attaque à distance (sifflet de flèche) |
| `death.ogg` | `RPG sounds/dropLeather.ogg` | Mort d'une unité |
| `heal.ogg` | `RPG sounds/bookFlip2.ogg` | Soin |
| `item.ogg` | `RPG sounds/handleSmallLeather.ogg` | Utilisation / réception d'objet |
| `promote.ogg` | `RPG sounds/bookFlip1.ogg` | Promotion |
| `victory.ogg` | `Jingle sounds/jingles_STEEL14.ogg` | Jingle de victoire |
| `defeat.ogg` | `Jingle sounds/jingles_STEEL09.ogg` | Jingle de défaite |

Les choix de `victory.ogg` et `defeat.ogg` sont indicatifs (jingles courts de même série) : ils peuvent être remplacés librement depuis l'onglet Assets de l'éditeur.

## Sprites des classes — Kenney Tiny Dungeon (CC0)

| Fichier | Tuile source | Description |
| --- | --- | --- |
| `sprites/classes/knight.png` | `tile_0097` | Chevalier (armure + épée) |
| `sprites/classes/paladin.png` | `tile_0096` | Paladin (armure + bouclier) |
| `sprites/classes/archer.png` | `tile_0088` avec arc ajouté en retouche manuelle (2 colonnes de pixels, palette d'origine — voir `docs/archer-retouche.png`) | Archer |
| `sprites/classes/brigand.png` | `tile_0085` avec retouche manuelle : capuche ajoutée (reprise de la tuile 88) puis recolorée comme les vêtements, eux-mêmes passés du gris au noir (palette d'origine — voir `docs/brigand-retouche.png`) | Brigand |
| `sprites/classes/chef.png` | `tile_0087` (chef de bandits couronné — sélection visuelle : `docs/chef-candidates.png`) | Chef brigand (boss du chapitre 2) |

- Source : https://kenney.nl/assets/tiny-dungeon (pack « Tiny Dungeon », 2022, tuiles 16×16)
- Licence : CC0 1.0 Universal — planche de vérification : [docs/tiny-dungeon-tiles.png](../../../docs/tiny-dungeon-tiles.png)
- Aucune attribution exigée ; crédit fourni par courtoisie.

Exception : `sprites/classes/villageois.png` est une **création pixel art originale réalisée pour TacticsForge** (licence MIT du projet), dessinée dans la palette du pack Tiny Dungeon pour rester cohérente avec les autres sprites de classes ; aucun pixel n'est extrait du pack.

## Musique de carte — OpenGameArt (CC0)

| Fichier | Source |
| --- | --- |
| `music/theme.ogg` (79 s, boucle) | « From Here to Where? » par Écrivain, https://opengameart.org/content/from-here-to-where (collection « CC0 – Fantasy Music & Sounds ») |

## Portraits et icônes de la démo (créations originales)

Les portraits de classes (`sprites/portraits/{knight,paladin,archer,brigand,chef}.png`, 32×32) et les icônes d'objets et de compétences (`sprites/items/*.png`, `sprites/skills/*.png`, 32×32) sont des **créations pixel art originales réalisées pour TacticsForge** (licence MIT du projet). Elles utilisent la palette de couleurs du pack Kenney Tiny Dungeon afin de rester cohérentes avec les sprites de classes, mais ne contiennent aucun pixel extrait du pack. Exception : `portraits/chef.png` est une variante du portrait brigand (tête décalée de 2 px vers le bas) surmontée d'une couronne argentée à 3 pointes reprenant les couleurs de la couronne de la tuile 87 (`139,155,180` / `192,203,220`) avec un joyau dans la couleur du portrait.

## Assets générés par IA (en pause)

La génération par IA (ComfyUI + SD 1.5, cf. `games/demo/assets/PROMPTS.md`) n'a pas atteint une qualité suffisante pour les sprites d'unités ; les assets manquants sont couverts par des packs CC0 (voir sections ci-dessus). L'option IA reste ouverte pour les portraits et icônes, avec la même traçabilité (modèle, prompt, seed, figure historique du domaine public).

Chaque asset généré par IA devra être tracé ici : nom du fichier, modèle utilisé, prompt, graine (seed), date de génération, et confirmation que la figure représentée est du domaine public.

## English summary

All assets bundled with the demo are **CC0 (public domain)**, shipped with the compiled game:

- **Kenney Asset Pack 1** (kenney.nl, mirrored at `iwenzhou/kenney`): terrain sprites, sound effects and jingles — full license in `KENNEY-LICENSE.txt`.
- **Kenney Tiny Dungeon**: the four class sprites (`knight` = tile 97, `paladin` = tile 96, `archer` = tile 88 with a hand-added bow, `brigand` = tile 85 with a hood added and its clothes recolored black; light manual pixel retouches, original palette only). Full verification sheet: `docs/tiny-dungeon-tiles.png`.
- Exception: `sprites/classes/villageois.png` (villager) is an **original pixel art sprite created for TacticsForge** (project MIT license) drawn in the Tiny Dungeon palette; no pixels were extracted from the pack.
- **Music**: "From Here to Where?" by Écrivain, https://opengameart.org/content/from-here-to-where (CC0).

No attribution is required (courtesy credit only). AI-generated assets are on hold; if any are ever added, they will be traced here (model, prompt, seed, public-domain historical figure).

## English summary

The class portraits (`sprites/portraits/*.png`) and the item/skill icons (`sprites/items/*.png`, `sprites/skills/*.png`) are **original pixel art created for TacticsForge** (project MIT license), drawn with the Kenney Tiny Dungeon color palette for visual consistency. No pixels were extracted from the pack. Exception: `portraits/chef.png` is a variant of the brigand portrait (head shifted 2 px down) topped with a silver 3-point crown reusing the tile 87 crown colors (`139,155,180` / `192,203,220`) plus a gem in the portrait color.
