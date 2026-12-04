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

## Assets générés par IA (à venir)

Les sprites de classes, portraits et icônes d'objets ne sont pas encore fournis : le moteur applique alors ses solutions de repli procédurales (couleurs, initiales, silence). Ils seront générés localement via ComfyUI + Stable Diffusion 1.5 d'après `games/demo/assets/PROMPTS.md`, sur la base de figures historiques du domaine public (guerre de Cent Ans).

Chaque asset généré par IA devra être tracé ici : nom du fichier, modèle utilisé, prompt, graine (seed), date de génération, et confirmation que la figure représentée est du domaine public.
