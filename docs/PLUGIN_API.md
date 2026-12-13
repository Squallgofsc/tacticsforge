# API de plugins

> English version: [en/PLUGIN_API.md](en/PLUGIN_API.md)

Les plugins sont des sources JavaScript (chaînes stockées dans `game.json` sous `"plugins"`) exécutées au lancement d'une partie, dans le navigateur du joueur. Ils étendent le moteur **sans modifier le noyau** — inspiré dans l'esprit de l'écosystème de plugins de SRPG Studio, écrit ici depuis zéro.

Chaque plugin reçoit un unique objet `api` :

| Membre | Signature | Description |
| --- | --- | --- |
| `variables` | `Record<string, string \| number \| boolean>` | variables d'événements de la partie (lecture/écriture directe) |
| `registerCommand` | `(type: string, handler: (args: Record<string, unknown>) => void \| Promise<void>) => void` | enregistre un gestionnaire pour un type de commande d'événement personnalisé. Le type doit être déclaré dans `customCommands` de `game.json` pour que le chargement l'accepte |
| `on` | `(trigger: "mapStart" \| "turnStart" \| "tileVisit" \| "unitDeath", handler: (payload) => void) => void` | s'abonne à un déclencheur ; le payload contient les paramètres du déclencheur (`turn`, `side`, `x`, `y`, `unit`) |
| `log` | `(...args: unknown[]) => void` | journalisation préfixée dans la console |

## Exemple

```js
// Commande personnalisée : faire trembler l'écran (type déclaré dans customCommands)
api.registerCommand("shake", (args) => {
  api.log("tremblement de", args.intensity);
});

// Hook : compter les tours joués
api.on("turnStart", (payload) => {
  api.variables.toursJoues = payload.turn;
});
```

## Garanties et limites

- Les plugins s'exécutent dans le même contexte que le jeu : ils ont techniquement accès au `document`. C'est un choix assumé (comme les plugins SRPG Studio), documenté plutôt que caché.
- Les erreurs de chargement d'un plugin (syntaxe, exception au chargement) sont signalées dans la console et n'interrompent pas la partie.
- Une commande personnalisée sans plugin enregistré lève une erreur au moment où l'événement l'exécute.
- Le noyau (`src/core`) ne dépend d'aucun plugin ; une partie sans `plugins` se comporte exactement comme sans l'API.
