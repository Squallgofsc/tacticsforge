# Format de projet — spécification v0

> English version: [en/PROJECT_FORMAT.md](en/PROJECT_FORMAT.md)

Un projet TacticsForge est un **dossier de fichiers texte lisibles**, versionnable dans git, contrairement à l'archive opaque (`data.dts`) de SRPG Studio. Chaque référence à un identifiant inexistant est une **erreur de chargement**, jamais un silence.

## Structure

```
mon-jeu/
  game.json            métadonnées, légende de terrain, terrains, classes, index des cartes
  maps/<id>.json       une carte de bataille par fichier
  (prévu v1) data/items.json, data/skills.json, data/events.json, scripts/, assets/
```

## Règles de validation

- Tout objet lu **refuse une clé inconnue**. Le message nomme le fichier, l'entrée et la clé, et propose la clé la plus proche : `maps/chapter1.json: unit "brigand-1": unknown key "clsss" - did you mean "class"?`
- Les identifiants (`id`, `class`, `side`, terrains) sont des chaînes uniques dans leur liste ; toute référence inconnue est une erreur.
- Les nombres sont bornés : `moveCost` ≥ 0 (0 = infranchissable), `defenseBonus` 0–100, `maxHp` ≥ 1, `minRange` ≤ `maxRange`, `formatVersion` = 1.
- Les cartes vérifient : `rows` de longueur `width`, exactement `height` lignes, chaque caractère présent dans `terrainLegend`, chaque unité dans les limites de la carte.

## game.json

```jsonc
{
  "title": { "fr": "La Vallée de Fer", "en": "The Iron Valley" },  // titre du jeu (texte multilingue, voir ci-dessous)
  "languages": ["fr", "en"],          // optionnel : langues du jeu (1 à 5 codes uniques comme "fr", "en" ou "pt-BR"), ["fr"] par défaut
  "formatVersion": 1,                // version du format (1 à ce jour)
  "terrainLegend": { ".": "plain", "f": "forest", "m": "mountain", "w": "water" },
  "terrain": [ /* voir ci-dessous */ ],
  "classes": [ /* voir ci-dessous */ ],
  "items": [ /* tableau, voir ci-dessous */ ],
  "skills": [ /* tableau, voir ci-dessous */ ],
  "customCommands": [],              // types de commande d'événement fournis par plugins
  "plugins": [],                     // sources JavaScript exécutées au lancement
  "sounds": { "select": "assets/sfx/select.ogg" },  // sons par événement, voir ci-dessous
  "maps": { "chapter1": "maps/chapter1.json" },
  "chapters": ["chapter1", "chapter2"],   // optionnel : ordre des chapitres de la campagne ; absent = partie mono-carte
  "startPoints": 100,                     // optionnel : points de départ pour les boutiques (0 par défaut)
  "credits": ["Sprites : Kenney Tiny Dungeon (CC0)"], // optionnel : lignes affichées sur l'écran de victoire final
  "strings": { "fr": { "status.select": "Choisissez votre héros" } }  // optionnel : surcharge des chaînes d'interface
}
```

### strings (objet, optionnel)

Surcharge des chaînes d'interface du runtime, par locale (`"fr"` et/ou `"en"`). Clés disponibles : `status.*`, `btn.*`, `menu.*`, `dialog.*`, `inv.*`, `info.*`, `objective.*`, `levelup.*`, `chapter.*`, `victory.*`, `prompt.*`, `alert.*`, `skill.confirm`. Les valeurs acceptent les paramètres `{name}`, `{hp}`, `{n}`, etc. (même syntaxe que les dictionnaires internes). Voir `src/runtime/i18n.ts` pour la liste complète.

Tous les chemins d'assets sont **relatifs au dossier du projet** (ex. `assets/sprites/classes/knight.png`). Un champ d'asset absent ou vide garde le rendu procédural / le silence : aucun asset n'est requis pour qu'un projet charge.

### Textes multilingues (LocalizedText)

Le champ optionnel `languages` de `game.json` déclare les langues du jeu : de **1 à 5 codes uniques** au format `fr`, `en` ou `pt-BR` (défaut : `["fr"]`). Ces codes sont indépendants de l'interface (l'interface du runtime reste en français/anglais) : ils servent aux contenus du créateur.

Quand un jeu déclare au moins deux langues, les textes affichés acceptent soit une **chaîne simple** (identique dans toutes les langues), soit un **objet de traduction inline** :

```jsonc
{
  "title": { "fr": "La Vallée de Fer", "en": "The Iron Valley" },
  "terrain": [ { "id": "plain", "name": { "fr": "Plaine", "en": "Plain" }, /* … */ } ]
}
```

Champs concernés : `title` du jeu, `name` des terrains, classes, objets, compétences, cartes et unités (renforts inclus), `text` des commandes `message`, `choice` et `objective`, ainsi que `options` des `choice`.

Règles :

- Chaque clé d'un objet de traduction doit être une langue déclarée, avec une valeur non vide (erreur de chargement sinon).
- Le joueur change la langue des textes avec le bouton de la barre d'outils (cycle parmi les langues du jeu) ; la langue du navigateur est détectée au premier lancement et le choix est mémorisé par jeu.
- Si une traduction manque dans la langue courante, le texte de la langue **par défaut** (première de `languages`) est affiché et une erreur est consignée dans la console.
- Une commande `choice` stocke dans sa variable le texte de la langue **par défaut** : les conditions `if` restent stables quelle que soit la langue d'affichage.
- L'éditeur propose un champ par langue pour chaque texte traduisible, avec un bouton de traduction automatique (API Translator du navigateur, Chrome/Edge ; traduisez manuellement ailleurs).
- La démo « La Vallée de Fer » et l'exemple « Les Îles de Brume » sont livrés bilingues français/anglais.

### terrain (tableau)

| Clé | Type | Description |
| --- | --- | --- |
| `id` | string | identifiant unique |
| `name` | string | nom affiché |
| `color` | string | couleur hexadécimale de rendu (fallback si aucun sprite) |
| `moveCost` | number | coût de déplacement, 0 = infranchissable |
| `defenseBonus` | number | réduction des dégâts subis, en %, 0–100 |
| `sprite` | string ? | sprite de tuile (PNG 44×44, sans couture) |

### classes (tableau)

| Clé | Type | Description |
| --- | --- | --- |
| `id` | string | identifiant unique |
| `name` | string | nom affiché |
| `color` | string ? | couleur de rendu de l'unité (sinon couleur par défaut du camp) |
| `sprite` | string ? | sprite d'unité (PNG 44×44, fond transparent) |
| `portrait` | string ? | portrait de dialogue (PNG 128×128) |
| `maxHp` | number | points de vie maximum |
| `attack` | number | attaque brute |
| `defense` | number | défense |
| `moveRange` | number | portée de déplacement par tour |
| `minRange` | number | distance d'attaque minimale |
| `maxRange` | number | distance d'attaque maximale |
| `items` | string[] ? | équipement par défaut (références d'objets) |
| `skill` | string ? | compétence utilisable une fois par bataille |
| `promotion` | string ? | identifiant de la classe évoluée ; les chaînes cycliques sont refusées |
| `growth` | object ? | taux de croissance en % (`maxHp`, `attack`, `defense`, 0-100), tirés à chaque montée de niveau (plafond 10) ; si aucun tir ne réussit, +1 PV garanti |

### items (tableau)

| Clé | Type | Description |
| --- | --- | --- |
| `id` | string | identifiant unique |
| `name` | string | nom affiché |
| `kind` | string | `weapon`, `armor` ou `consumable` |
| `icon` | string ? | icône de l'objet (PNG 32×32) |
| `attack` | number ? | bonus d'attaque (`weapon` uniquement) |
| `defense` | number ? | bonus de défense (`armor` uniquement) |
| `heal` | number ? | PV restaurés par usage (`consumable` uniquement) |
| `uses` | number ? | usages restants (`consumable` uniquement, 1 par défaut) |
| `motion` | string ? | type d'animation de combat : `slash` (défaut), `shot` (projectile) ou `magic` (aura) |

L'équipement équippé est la meilleure arme + la meilleure armure (les bonus ne se cumulent pas entre armes). Les consommables se débarrassent une fois leurs usages épuisés.

### sounds (objet, optionnel)

Clés autorisées : `select`, `move`, `attack`, `attackBow`, `death`, `heal`, `item`, `promote`, `turnStart`, `cancel`, `victory`, `defeat`. Valeurs : chemins de fichiers audio (OGG recommandé). Les clés absentes restent silencieuses.

### skills (tableau)

| Clé | Type | Description |
| --- | --- | --- |
| `id` | string | identifiant unique |
| `name` | string | nom affiché |
| `kind` | string | `strike` (attaque renforcée sur une cible à portée) ou `heal` (se soigne soi-même) |
| `icon` | string ? | icône de la compétence (PNG 32×32) |
| `power` | number | bonus de dégâts ou PV restaurés |
| `motion` | string ? | type d'animation de combat pour une compétence `strike` : `slash`, `shot` ou `magic` |

## maps/<id>.json

```jsonc
{
  "name": "Chapitre 1 : La Vallée de Fer",
  "width": 12,
  "height": 8,
  "rows": [ "ww........ww", "..." ],   // width caractères par ligne, height lignes
  "music": "assets/music/map-theme.ogg",  // optionnel : musique de la carte, en boucle
  "winCondition": { "kind": "rout" },    // optionnel : voir « conditions de victoire » ci-dessous
  "loseCondition": { "kind": "unitDead", "unit": "p1" }, // optionnel : voir « conditions de défaite » ci-dessous
  "prep": true,                           // optionnel : affiche l'écran de préparation de bataille avant la carte
  "shop": [ { "item": "potion", "price": 30 } ], // optionnel : boutique de l'écran de préparation (débourse les points)
  "clearPoints": 50,                      // optionnel : points gagnés à la fin de la carte
  "reinforcements": [ { "id": "r1", "name": "Renfort", "class": "brigand", "side": "enemy", "x": 5, "y": 3, "turn": 3 } ], // optionnel : voir « renforts »
  "units": [
    { "id": "sir-roland", "name": "Sir Roland", "class": "knight", "side": "player", "x": 2, "y": 6 }
  ]
}
```

### conditions de victoire (`winCondition`, optionnel)

| Forme | Effet |
| --- | --- |
| `{ "kind": "rout" }` | défaut : tous les ennemis hors de combat |
| `{ "kind": "boss", "unit": "id" }` | l'unité désignée (ou un renfort du même id) est hors de combat |
| `{ "kind": "survive", "turns": 3 }` | survivre jusqu'au début du tour 4 |
| `{ "kind": "defend", "unit": "id", "turns": 3 }` | comme `survive`, et la défaite est immédiate si l'unité désignée tombe |
| `{ "kind": "escape", "unit": "id", "x": 5, "y": 2 }` | l'unité désignée commet un déplacement sur la case indiquée |

### conditions de défaite (`loseCondition`, optionnel)

| Forme | Effet |
| --- | --- |
| `{ "kind": "unitDead", "unit": "id" }` | défaite si l'unité désignée tombe (en plus de la règle standard : tous les joueurs hors de combat) |
| `{ "kind": "turnsOver", "turns": 10 }` | défaite au début du tour 11 |

### renforts (`reinforcements`, optionnel)

Chaque renfort est une unité (même format que `units`, ids uniques compris) avec un champ `turn` supplémentaire. Elle n'est pas présente au chargement et apparaît au début du tour indiqué. Un renfort peut aussi être invoqué par la commande d'événement `spawn` (par exemple avec `"turn": 99` pour qu'il n'apparaisse jamais seul). Les événements et conditions peuvent référencer les ids de renforts comme n'importe quelle unité.

### points et boutique (`startPoints`, `shop`, `clearPoints`)

Les points forment la monnaie de campagne : `startPoints` définit le capital initial (0 par défaut), chaque carte terminée rapporte `clearPoints`, et l'écran de préparation (`prep: true` ou boutique non vide) permet d'acheter les objets de `shop` pour une unité au choix. Le solde et les achats sont conservés dans les sauvegardes.

### unit (objet du tableau `units`)

| Clé | Type | Description |
| --- | --- | --- |
| `id` | string | identifiant unique dans la carte |
| `name` | string | nom affiché |
| `class` | string | référence à une classe de `game.json` |
| `side` | string | `player`, `enemy` ou `npc` |
| `x`, `y` | number | position de départ, dans les limites de la carte |
| `items` | string[] ? | équipement spécifique (sinon celui de la classe) |
| `level` | number ? | niveau de départ (1 par défaut, plafond 10) |
| `xp` | number ? | XP de départ dans le niveau (0 par défaut) |
| `growth` | object ? | taux de croissance propre à l'unité, prioritaire sur celui de la classe |
| `xpRate` | number ? | pourcentage de gain d'XP (100 par défaut) |

Les unités `npc` sont neutres : ni le joueur ni l'IA ne les contrôlent, l'IA ne les cible pas, et le joueur ne peut pas les attaquer. Elles ne comptent pas dans les conditions de défaite standard.

### events (tableau, optionnel)

Chaque événement associe un **déclencheur** à une liste de **commandes** exécutées dans l'ordre. Les ids d'événement sont uniques dans la carte ; un événement à déclencheur ponctuel (début de carte, visite de case, mort d'unité, début de tour avec numéro) ne s'exécute qu'une fois par partie.

Un événement peut porter un tableau `conditions` (voir « conditions d'apparition ») : il ne se déclenche que si toutes les conditions sont vraies au moment du trigger — c'est l'équivalent des pages d'événement conditionnelles.

```jsonc
{
  "events": [
    {
      "id": "intro",
      "trigger": { "kind": "mapStart" },
      "commands": [
        { "type": "objective", "text": "Vaincre tous les brigands" },
        { "type": "message", "text": "Sir Roland : En avant !" },
        { "type": "choice", "text": "Quel plan ?", "options": ["Frontal", "Prudent"], "variable": "plan" },
        { "type": "if", "condition": { "variable": "plan", "op": "equals", "value": "Prudent" }, "then": [ /* … */ ], "else": [ /* … */ ] }
      ]
    }
  ]
}
```

#### trigger

| Clé | Type | Description |
| --- | --- | --- |
| `kind` | string | `mapStart`, `turnStart`, `tileVisit` ou `unitDeath` |
| `turn` | number ? | `turnStart` uniquement : numéro de tour (1-based) ; si absent, l'événement se rejoue à chaque tour |
| `side` | string ? | `turnStart` uniquement : `player` ou `enemy` |
| `x`, `y` | number ? | `tileVisit` uniquement : case surveillée |
| `unit` | string ? | `unitDeath` uniquement : référence à une unité de la carte |

#### command

| `type` | Clés | Effet |
| --- | --- | --- |
| `message` | `text`, `speaker` ?, `position` ? | affiche une boîte de dialogue ; `speaker` référence une unité et affiche le portrait de sa classe ; `position` vaut `top` ou `bottom` (défaut) |
| `choice` | `text`, `options` (≥ 2), `variable`, `speaker` ?, `position` ? | affiche un choix avec portrait ; la valeur choisie est stockée dans la variable |
| `setVariable` | `name`, `value` (string, number ou boolean) | définit une variable d'événement |
| `addVariable` | `name`, `value` (number) | incrémente une variable (0 si absente) |
| `if` | `condition`, `then`, `else` ? | exécute la branche selon la condition |
| `objective` | `text` | définit l'objectif affiché pendant la carte |
| `promote` | `unit` | promeut l'unité vers la classe `promotion` de sa classe actuelle |
| `giveItem` | `unit`, `item`, `uses` ? | ajoute un objet à l'inventaire de l'unité |
| `victory` | — | force la victoire et interrompt la chaîne |
| `defeat` | — | force la défaite et interrompt la chaîne |
| `nextChapter` | — | termine la carte en cours et enchaîne sur le chapitre suivant (nécessite `chapters` dans `game.json`) ; les variables d'événement sont conservées |
| `goToChapter` | `map` | comme `nextChapter`, mais saute vers la carte nommée (campagne non linéaire) ; l'id doit exister dans `maps` |
| `spawn` | `unit` | invoque immédiatement le renfort nommé de la carte en cours |
| `shake` | `duration` ?, `strength` ? | tremblement d'écran (ms et amplitude en pixels ; défauts 400 ms / 8 px) |
| *(types personnalisés)* | libre | exécutés par un plugin via `api.registerCommand` ; tout type absent des commandes standard doit être déclaré dans `customCommands` de `game.json` |

Toute commande (hors `if`, qui a sa propre `condition`) accepte un tableau `when` de conditions d'apparition : la commande est ignorée si une condition est fausse.

#### condition

| Clé | Type | Description |
| --- | --- | --- |
| `variable` | string | nom de la variable testée |
| `op` | string | `equals`, `greaterThan` ou `lessThan` |
| `value` | string, number ou boolean | valeur de comparaison (`greaterThan`/`lessThan` exigent des nombres) |

#### conditions d'apparition (`conditions` d'événement, `when` de commande)

Tableau de conditions **toutes requises**, discriminées par `kind` :

| Forme | Effet |
| --- | --- |
| `{ "kind": "variable", "variable": "v", "op": "equals", "value": 1 }` | teste une variable d'événement (mêmes `op` que `if`) |
| `{ "kind": "unitDead", "unit": "id" }` | l'unité est absente ou hors de combat |
| `{ "kind": "unitAlive", "unit": "id" }` | l'unité est présente et vivante |
| `{ "kind": "turn", "atLeast": 3, "atMost": 5 }` | numéro de tour courant dans la fourchette (`atLeast` ou `atMost` requis) |

## Règles de jeu standardisées (v0)

- Les unités démarrent à `maxHp` de leur classe.
- Dégâts : `max(1, round((attack - defense) * (1 - defenseBonus_terrain_défenseur / 100)))`.
- Riposte : si le défenseur survit et que la distance est dans sa portée, il riposte avec la même formule.
- Victoire : selon `winCondition` (défaut : tous les ennemis hors de combat), ou commande `victory`. Défaite : tous les joueurs hors de combat, `loseCondition` violée, ou commande `defeat`.
- Renforts : apparaissent au début du tour indiqué, ou via la commande `spawn`.
- XP : `10` par coup porté, `+30` par mise hors de combat, multipliés par `xpRate` de l'unité ; niveau à 100 XP, plafond 10 ; les croissances utilisent `growth` de l'unité si défini, sinon celui de la classe.
- Événements : `mapStart` au chargement de la carte, `tileVisit` quand une unité du joueur finit son déplacement sur la case, `unitDeath` quand une unité tombe au combat, `turnStart` au début de chaque tour du joueur.

## Décisions de conception (issues de l'audit)

1. **Dossier lisible plutôt qu'archive** : diff git significatif, outils externes triviaux, pas de format chiffré à contourner.
2. **Erreurs pédagogiques** : la charge entière échoue avec le premier problème rencontré, nommé précisément (leçon du format strict d'OpenTacticsEngine, réimplémentée de zéro).
3. **Rendu découplé des données** : la couleur de terrain vit dans les données du jeu, pas dans le moteur — un futur éditeur n'a rien à deviner.
4. **Idempotence** : le moteur clone l'état au chargement ; les fichiers du projet ne sont jamais mutés pendant une partie.
