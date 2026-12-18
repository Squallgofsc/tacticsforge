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
  "title": "La Vallée de Fer",       // titre du jeu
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
  "strings": { "fr": { "status.select": "Choisissez votre héros" } }  // optionnel : surcharge des chaînes d'interface
}
```

### strings (objet, optionnel)

Surcharge des chaînes d'interface du runtime, par locale (`"fr"` et/ou `"en"`). Clés disponibles : `status.*`, `btn.*`, `menu.*`, `dialog.*`, `inv.*`, `info.*`, `objective.*`, `levelup.*`, `chapter.*`, `victory.*`, `prompt.*`, `alert.*`, `skill.confirm`. Les valeurs acceptent les paramètres `{name}`, `{hp}`, `{n}`, etc. (même syntaxe que les dictionnaires internes). Voir `src/runtime/i18n.ts` pour la liste complète.

Tous les chemins d'assets sont **relatifs au dossier du projet** (ex. `assets/sprites/classes/knight.png`). Un champ d'asset absent ou vide garde le rendu procédural / le silence : aucun asset n'est requis pour qu'un projet charge.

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

## maps/<id>.json

```jsonc
{
  "name": "Chapitre 1 : La Vallée de Fer",
  "width": 12,
  "height": 8,
  "rows": [ "ww........ww", "..." ],   // width caractères par ligne, height lignes
  "music": "assets/music/map-theme.ogg",  // optionnel : musique de la carte, en boucle
  "winCondition": { "kind": "rout" },    // optionnel : `rout` (défaut, tous les ennemis morts) ou `{ "kind": "boss", "unit": "chef-brigand" }`
  "units": [
    { "id": "sir-roland", "name": "Sir Roland", "class": "knight", "side": "player", "x": 2, "y": 6 }
  ]
}
```

### unit (objet du tableau `units`)

| Clé | Type | Description |
| --- | --- | --- |
| `id` | string | identifiant unique dans la carte |
| `name` | string | nom affiché |
| `class` | string | référence à une classe de `game.json` |
| `side` | string | `player` ou `enemy` |
| `x`, `y` | number | position de départ, dans les limites de la carte |
| `items` | string[] ? | équipement spécifique (sinon celui de la classe) |

### events (tableau, optionnel)

Chaque événement associe un **déclencheur** à une liste de **commandes** exécutées dans l'ordre. Les ids d'événement sont uniques dans la carte ; un événement à déclencheur ponctuel (début de carte, visite de case, mort d'unité, début de tour avec numéro) ne s'exécute qu'une fois par partie.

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
| `message` | `text`, `speaker` ? | affiche une boîte de dialogue ; `speaker` référence une unité et affiche le portrait de sa classe |
| `choice` | `text`, `options` (≥ 2), `variable`, `speaker` ? | affiche un choix avec portrait ; la valeur choisie est stockée dans la variable |
| `setVariable` | `name`, `value` (string, number ou boolean) | définit une variable d'événement |
| `addVariable` | `name`, `value` (number) | incrémente une variable (0 si absente) |
| `if` | `condition`, `then`, `else` ? | exécute la branche selon la condition |
| `objective` | `text` | définit l'objectif affiché pendant la carte |
| `promote` | `unit` | promeut l'unité vers la classe `promotion` de sa classe actuelle |
| `giveItem` | `unit`, `item`, `uses` ? | ajoute un objet à l'inventaire de l'unité |
| `victory` | — | force la victoire et interrompt la chaîne |
| `defeat` | — | force la défaite et interrompt la chaîne |
| `nextChapter` | — | termine la carte en cours et enchaîne sur le chapitre suivant (nécessite `chapters` dans `game.json`) ; les variables d'événement sont conservées |
| *(types personnalisés)* | libre | exécutés par un plugin via `api.registerCommand` ; tout type absent des commandes standard doit être déclaré dans `customCommands` de `game.json` |

#### condition

| Clé | Type | Description |
| --- | --- | --- |
| `variable` | string | nom de la variable testée |
| `op` | string | `equals`, `greaterThan` ou `lessThan` |
| `value` | string, number ou boolean | valeur de comparaison (`greaterThan`/`lessThan` exigent des nombres) |

## Règles de jeu standardisées (v0)

- Les unités démarrent à `maxHp` de leur classe.
- Dégâts : `max(1, round((attack - defense) * (1 - defenseBonus_terrain_défenseur / 100)))`.
- Riposte : si le défenseur survit et que la distance est dans sa portée, il riposte avec la même formule.
- Victoire : tous les ennemis hors de combat, ou commande `victory`. Défaite : tous les joueurs hors de combat, ou commande `defeat`.
- Événements : `mapStart` au chargement de la carte, `tileVisit` quand une unité du joueur finit son déplacement sur la case, `unitDeath` quand une unité tombe au combat, `turnStart` au début de chaque tour du joueur.

## Décisions de conception (issues de l'audit)

1. **Dossier lisible plutôt qu'archive** : diff git significatif, outils externes triviaux, pas de format chiffré à contourner.
2. **Erreurs pédagogiques** : la charge entière échoue avec le premier problème rencontré, nommé précisément (leçon du format strict d'OpenTacticsEngine, réimplémentée de zéro).
3. **Rendu découplé des données** : la couleur de terrain vit dans les données du jeu, pas dans le moteur — un futur éditeur n'a rien à deviner.
4. **Idempotence** : le moteur clone l'état au chargement ; les fichiers du projet ne sont jamais mutés pendant une partie.
