# Prompts de génération (v2) — démo « La Vallée de Fer »

Prompts pour ComfyUI + SD 1.5. Version 2 : corrige les défauts rencontrés en v1 (mauvais cadrage, personnages en double, identité floue, style non homogène). Consigne prompt + seed + modèle dans `assets/CREDITS.md` pour chaque asset conservé.

## Diagnostic des défauts v1 → corrections v2

| Défaut constaté | Cause | Correction |
| --- | --- | --- |
| Tête coupée / mauvais cadrage | « top-down view » contredit « full body » ; SD 1.5 cadre par défaut en plan taille | Vue unique « three-quarter view » + bloc cadrage verrouillé avec pondération `(full body:1.3)`, pieds et tête exigés, et négatifs anti-crop |
| Personnages en double | Aucune contrainte de quantité | `(single character:1.3)` en tête + négatifs `duplicate, twins, two characters, clone` |
| Unités méconnaissables | Jargon historique non appris par SD 1.5 (« 14th century French man-at-arms ») | Descriptions **visuelles concrètes** (matière + pièce d'armure + arme + couleur de vêtement), placées tôt dans le prompt |
| Pas d'unité de style | Préfixe de style trop générique, palette non spécifiée | Bloc de style **unique et verrouillé** (même palette nommée dans chaque prompt, contour noir 1 px, ombrage plat) + même session + post-traitement commun (réduction nearest-neighbor + quantification de palette) |

## Réglages communs

| Paramètre | Valeur |
| --- | --- |
| Résolution | 512×512 (réduction nearest-neighbor ensuite) |
| Steps | 25-30 |
| CFG | 7 |
| Sampler | DPM++ 2M Karras |
| Seed | **Un seed verrouillé par personnage** ; testez 4-6 seeds et gardez le meilleur |
| Session | Générez les 4 unités **dans la même session** (même checkpoint, même VAE, même sampler) et **gelez ce réglage entre les tests** : changer de checkpoint d'un test à l'autre invalide toute comparaison |
| À éviter | Hires-fix / refiner / upscale (réintroduisent de l'anti-aliasing et détruisent le style pixel) |
| **Fortement recommandé** | Un **LoRA pixel art SD 1.5** (Civitai, recherchez « pixel art », prenez le mieux noté pour SD 1.5, poids 0.8-1.0, avec son trigger word). SD 1.5 de base connaît mal « pixel art » : sans LoRA il produit de l'illustration ou des trames. Si le LoRA a un trigger word, mettez-le en tête et retirez « pixel art » du prompt |

## Workflow ComfyUI minimal (vérifié)

```
Load Checkpoint (v1-5) → Load LoRA (pixel art, strength 0.9) → CLIP Text Encode (+/−)
                                          ↓
Empty Latent 512×512 → KSampler (DPM++ 2M Karras, steps 25-30, CFG 7) → VAE Decode → Save Image
```

Pièges relevés lors des premiers tests :

- **Copier-coller les blocs ci-dessous, jamais de saisie manuelle** : un test a perdu toutes ses pondérations (`(token:1.3)` retapé en `(token)(1:1)` = poids neutre, sans effet) et corrompu le bloc de style (`black (imp outline`).
- Syntaxe de pondération ComfyUI : parenthèses **autour** du token, deux-points, `(token:1.3)`.
- Le nœud **Load LoRA** s'intercale entre Load Checkpoint et KSampler : les sorties MODEL et CLIP passent toutes deux par lui ; fichier `.safetensors` dans `ComfyUI/models/loras/`.
- Conserver la palette telle quelle et les négatifs anti-animal : ce sont les garde-fous identifiés par les tests.

## Bloc de style commun (identique mot pour mot dans chaque prompt)

```
(pixel art:1.4), 16-bit retro video game sprite, clean thick pixels, black 1px outline, flat shading, limited 12-color palette (dark navy, steel grey, silver, gold, crimson, forest green, brown, tan skin, off-white), three-quarter view, plain solid light grey background
```

## Bloc de cadrage (unités seulement, à la fin du prompt)

```
(single character:1.3), (full body:1.3), head to feet visible, standing pose, centered, feet on the ground
```

## Prompt négatif commun

```
blurry, photorealistic, photo, 3d render, text, watermark, signature, cropped, out of frame, head cut off, feet cut off, close-up, portrait crop, (multiple characters:1.3), two people, duplicate, twins, clone, (anthropomorphic:1.3), animal, cat, furry, beast, yellow skin, illustration, painting, sketch, halftone, cross-hatching, detailed shading, high detail, robot, mech, grid background, video game screenshot, extra limbs, deformed hands, detailed background, gradient background, jpeg artifacts, anti-aliasing
```

Leçon v2.1 : les emblèmes héraldiques (« gold lion emblem ») sont surpondérés par SD 1.5 — le modèle fusionne l'animal avec le personnage (chevalier transformé en chat doré lors du test v2). À 44×44, un emblème serait de toute façon invisible : ne nommez jamais d'animal dans les prompts d'unités ; la couleur de la cotte suffit à identifier le camp.

Leçon v2.2 (tests 3 seeds v2.1) : l'identité et le cadrage sont acquis (2 humains bien cadrés sur 3), mais sans LoRA le style reste aléatoire — illustration propre, trame d'impression, voire robot sur grille (« SNES » a dérivé vers un souvenir de console, d'où « retro video game » et les négatifs `robot, mech, grid background`). Si un essai donne une belle illustration propre (comme le test 00004), récupérez-la en secours : img2img avec le LoRA pixel art à denoise 0.4, puis réduction 44 px + quantification. Et rappelez-vous : changer de checkpoint entre deux tests fausse toute comparaison.

## Unités — 44×44 final, fond transparent (détourage après réduction)

Structure : **bloc de style + identité visuelle (3-5 tokens concrets, couleurs d'abord) + bloc de cadrage**. Les couleurs de vêtement font partie de l'identité : ne les changez pas d'un essai à l'autre.

| Fichier | Prompt d'identité (entre le bloc de style et le bloc de cadrage) |
| --- | --- |
| `classes/knight.png` | (human male knight:1.3), mail hauberk, (blue surcoat:1.2), round steel shield in left hand, one-handed sword, leather boots |
| `classes/paladin.png` | male knight commander, polished plate armor, (purple tabard:1.2), gold cross emblem, long red cape, greatsword |
| `classes/archer.png` | female archer, (green hooded cloak:1.2), leather quiver on back, longbow in hand, leather boots |
| `classes/brigand.png` | male bandit, (dark brown rough tunic:1.2), leather cap, rusty hand axe, dirty grey pants |

Astuce lisibilité : à 44×44, des proportions légèrement stylisées (tête un peu grande) se lisent mieux. Si le résultat est trop fin, ajoutez `chibi proportions` après l'identité et conservez-le pour les 4 unités.

Variantes : gardez le même prompt et changez uniquement le seed pour explorer ; gardez le même seed et changez un seul token d'identité pour corriger un détail.

## Portraits — 128×128 final, buste

Même bloc de style (sans « three-quarter view »), puis :

| Fichier | Prompt |
| --- | --- |
| `portraits/sir-roland.png` | (single bust portrait:1.3), kind determined male knight face, brown hair, mail coif, blue surcoat collar, head and shoulders, centered, facing viewer |
| `portraits/ela.png` | (single bust portrait:1.3), confident smiling young female archer face, freckles, green hood, head and shoulders, centered, facing viewer |
| `portraits/brigand.png` | (single bust portrait:1.3), angry unshaven male bandit face, scar on cheek, leather cap, head and shoulders, centered, facing viewer |

Négatif commun + `feet, body below shoulders, cropped face, multiple heads`.

## Objets — 32×32 final (générez en 512, réduisez à 256 puis 32)

| Fichier | Prompt |
| --- | --- |
| `items/lame-longue.png` | (single item:1.3), longsword with diagonal blade, gold crossguard, game inventory icon, centered |
| `items/arc-long.png` | (single item:1.3), wooden longbow with string, game inventory icon, centered |
| `items/armure-cuir.png` | (single item:1.3), brown leather armor chest piece, game inventory icon, centered |
| `items/potion.png` | (single item:1.3), red healing potion in glass flask, gold cap, game inventory icon, centered |

## Compétences — 32×32 final

| Fichier | Prompt |
| --- | --- |
| `skills/fureur.png` | (single icon:1.3), shouting warrior head with rage aura and impact lines, crimson tones, game skill icon, centered |
| `skills/premier-soin.png` | (single icon:1.3), glowing open hand with healing sparkles, gold and white light, game skill icon, centered |

## Interface

| Fichier | Prompt |
| --- | --- |
| `ui/cursor.png` | (single ui element:1.3), golden square bracket selection frame, thin corners only, game ui icon, centered |
| `ui/objective.png` | (single ui element:1.3), small golden banner flag on pole, game ui icon, centered |

## Après génération — checklist (c'est elle qui unifie le style)

1. **Sélection** : générez 4-6 seeds par asset, gardez le meilleur ; ne retouchez pas les perdants.
2. **Réduction nearest-neighbor** (LibreSprite, Piskel, ou Aseprite) : 512 → 44 px (unités), 128 px (portraits), 32 px (icônes). La réduction agressive fusionne les styles entre images : c'est l'étape qui « pixelise » et homogénéise.
3. **Quantification de palette** : réduisez chaque image à la palette commune (les 12 couleurs du bloc de style). Dans Piskel/LibreSprite : importez la palette puis « reduce color count ». Aseprite : `Sprite → Color Mode → Indexed` avec palette partagée.
4. **Détourage** : supprimez le fond gris sur les unités/portraits/icônes (baguette magique sur le fond uni + tolérance faible).
5. **Test de lisibilité** : affichez l'asset à sa taille finale sur une carte de la couleur des terrains du jeu. S'il n'est pas lisible en 44 px, il est trop détaillé — reprenez au seed suivant.
6. **Traçabilité** : consignez fichier, modèle, prompt, seed dans `assets/CREDITS.md`.

## English summary

This file documents the AI sprite-generation experiments for the demo (ComfyUI + Stable Diffusion 1.5, local): common settings, 18 MVP prompts (4 class sprites, 4 seamless terrain tiles, 3 portraits, 4 item icons, 2 skill icons, UI), and a post-generation checklist (seed selection, nearest-neighbor downscaling, palette quantization, background removal, legibility test, traceability).

**Status: on hold.** Despite iterative prompt tuning and two pixel-art LoRAs, results lacked framing, identity and style consistency, so missing graphic and sound assets are covered by free CC0 packs (see `CREDITS.md`). The prompts and checklist below remain usable if you want to try AI generation for portraits or icons.
