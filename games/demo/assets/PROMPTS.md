# Prompts de génération — démo « La Vallée de Fer »

Prompts pour ComfyUI + SD 1.5 (ou SDXL + [Pixel Art XL](https://huggingface.co/nerijs/pixel-art-xl)). Consignés ici conformément à la politique de traçabilité de [docs/ASSETS.md](../../../docs/ASSETS.md) : note le seed réellement utilisé pour chaque asset conservé dans `assets/CREDITS.md`.

## Réglages communs

| Paramètre | Valeur |
| --- | --- |
| Résolution | 512×512 (réduire ensuite en nearest-neighbor vers la taille cible) |
| Steps | 20-28 (LCM-LoRA / SD-Turbo : 4-8) |
| CFG | 6-8 |
| Sampler | DPM++ 2M Karras |
| Stratégie | **Un seed par personnage**, verrouillé entre les variantes ; même palette pour les 4 unités |

**Prompt de style commun** (préfixer chaque prompt positif) :
```
pixel art, game sprite, 16-bit SNES style, clean pixels, limited palette, top-down view
```

**Prompt négatif commun** :
```
blurry, photo, realistic, 3d render, text, watermark, signature, anti-aliasing, gradient background, jpeg artifacts
```

## Unités — 44×44 final, fond transparent (détourer ensuite)

Même seed pour les quatre ; c'est le costume qui change (sources d'inspiration : enluminures et effigies du XIVᵉ siècle, domaine public).

| Fichier | Prompt positif (après le préfixe commun) |
| --- | --- |
| `classes/knight.png` | single male knight, 14th century French man-at-arms, mail hauberk, blue surcoat with gold heraldic lion, sword and shield, centered, full body, transparent background, facing camera |
| `classes/paladin.png` | same knight promoted, 14th century French knight commander, polished plate armor over mail, purple tabard with gold cross, flowing cape, centered, full body, transparent background, facing camera |
| `classes/archer.png` | single female archer, 14th century English longbowwoman, green hood and quiver, longbow in hand, centered, full body, transparent background, facing camera |
| `classes/brigand.png` | single male bandit, medieval robber, dark rough tunic, leather cap, rusty axe, shifty pose, centered, full body, transparent background, facing camera |

## Terrains — 44×44 final, **sans couture** (tileable)

| Fichier | Prompt positif (après le préfixe commun) |
| --- | --- |
| `terrain/plain.png` | grass field tile, short green grass with tiny tufts, seamless tileable texture, no borders, flat lighting |
| `terrain/forest.png` | dense forest tile seen from above, dark green canopy, tree crowns, seamless tileable texture |
| `terrain/mountain.png` | rocky mountain peak tile, grey stone with light snow on top, seen from above, seamless tileable texture |
| `terrain/water.png` | river water tile, blue water with small simple wave lines, seen from above, seamless tileable texture |

## Portraits — 128×128 final, buste, fond transparent

| Fichier | Prompt positif (après le préfixe commun) |
| --- | --- |
| `portraits/sir-roland.png` | portrait bust of a noble medieval French knight, 14th century, kind determined face, brown hair, mail coif, blue surcoat, facing left, dialogue portrait |
| `portraits/ela.png` | portrait bust of a young medieval archer woman, 14th century, confident smile, green hood, freckles, facing right, dialogue portrait |
| `portraits/brigand.png` | portrait bust of a medieval bandit leader, unshaven, scar on cheek, leather cap, dark tunic, angry expression, facing left, dialogue portrait |

## Objets — 32×32 final

| Fichier | Prompt positif (après le préfixe commun) |
| --- | --- |
| `items/lame-longue.png` | item icon of a longsword, diagonal blade, simple pixel icon, transparent background |
| `items/arc-long.png` | item icon of a longbow, wooden bow with string, simple pixel icon, transparent background |
| `items/armure-cuir.png` | item icon of a leather armor chest piece, simple pixel icon, transparent background |
| `items/potion.png` | item icon of a red healing potion in a glass flask, simple pixel icon, transparent background |

## Compétences — 32×32 final

| Fichier | Prompt positif (après le préfixe commun) |
| --- | --- |
| `skills/fureur.png` | skill icon of a shouting warrior head with impact lines, rage aura, simple pixel icon, transparent background |
| `skills/premier-soin.png` | skill icon of a glowing hand with sparkle, healing light, simple pixel icon, transparent background |

## Interface

| Fichier | Prompt positif (après le préfixe commun) |
| --- | --- |
| `ui/cursor.png` | UI selection cursor, golden square bracket frame, thin, simple pixel icon, transparent background |
| `ui/objective.png` | small banner flag icon, golden, simple pixel icon, transparent background |

## Après génération (checklist)

1. Réduire en nearest-neighbor (LibreSprite/Piskel) vers la taille cible.
2. Verrouiller la palette des 4 unités sur une même palette (15-20 couleurs).
3. Détourer proprement les fonds (tests de transparence sur fond de carte).
4. Enregistrer en PNG-32 dans `games/demo/assets/sprites/...`.
5. Consigner prompt + seed + modèle dans `assets/CREDITS.md`.
