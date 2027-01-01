# Tutoriel — créer son premier jeu en 30 minutes

Ce tutoriel vous guide pas à pas : vous allez créer **Les Îles de Brume**, un petit jeu de 2 chapitres avec promotion, compétence et surcharge de chaînes d'interface. Le résultat complet se trouve dans `games/example/` — n'hésitez pas à le comparer à votre travail. La version livrée est aussi bilingue français/anglais ; pour traduire les textes de votre propre jeu, voir « Textes multilingues » dans [PROJECT_FORMAT.md](PROJECT_FORMAT.md).

## Prérequis

```bash
npm install
npm run dev
```

Ouvrez `http://localhost:5173/` : l'éditeur visuel est la page d'accueil (la démo jouable est dans l'onglet « Démo »). Aucune ligne de code n'est nécessaire pour ce tutoriel.

## Étape 1 — Le squelette du projet (~5 min)

Dans l'éditeur, chaque onglet modifie une partie du `game.json`. Partez de la démo (elle est chargée par défaut) ou créez vos données :

1. **Onglet Terrains** : gardez 4 terrains (plaine, forêt, montagne, rivière). La rivière a un coût de déplacement 0 : infranchissable.
2. **Onglet Classes** : créez « Écuyer » (PV 26, Att 10, Déf 6, Dép 4), « Chevalier » (PV 38, Att 14, Déf 10, Dép 5), « Arpenteuse » (portée 2–2), « Pillard » et « Capitaine pillard ».
3. **Onglet Compétences** : « Premier soin » (type Soin, puissance 8) et « Fureur » (type Frappe, puissance 5).
4. **Onglet Objets** : « Épée courte » (arme, +2 att), « Arc long » (arme, +1 att), « Armure de cuir » (armure, +2 déf), « Potion » (consommable, soin 10, 2 utilisations).

## Étape 2 — Promotion et compétence (~5 min)

Dans l'onglet Classes, ouvrez « Écuyer » :

- **promotion** : `chevalier` — au niveau 10 (ou via la commande d'événement `promote`), l'Écuyer devient Chevalier et gagne ses stats.
- **skill** : `premier-soin` — l'Écuyer pourra se soigner via le menu Compétence.
- **growth** : ajustez les taux de croissance (0–100) : ils déterminent les gains de stats à chaque niveau.

## Étape 3 — La première carte (~10 min)

1. **Onglet Carte** : peignez le terrain avec les pinceaux (clic gauche = peindre). Placez vos unités bleues (Maël, Ysa) et les pillards rouges avec l'outil unité.
2. **Onglet Événements** : créez un événement déclenché « au lancement de la carte » (`mapStart`) :
   - commande `objectif` : « Vaincre tous les pillards » ;
   - commande `message` avec **orateur** : le portrait de l'orateur s'affiche dans la boîte de dialogue.
3. Ajoutez un événement « à la mort d'une unité » (`unitDeath`, unité `pillard-2`) avec un message de réaction.

Astuce : le panneau Cartes (dans Carte) permet de créer plusieurs cartes et de définir l'ordre des chapitres (mode campagne).

## Étape 4 — Le chapitre 2 et le boss (~5 min)

1. Créez une seconde carte « Le repaire de la falaise ».
2. Placez le « Capitaine pillard » — c'est le **boss**.
3. Dans les réglages de la carte, choisissez la condition de victoire **Boss** et désignez le capitaine. La campagne se poursuit automatiquement : les survivants du chapitre 1 (HP, XP, objets, promotion) passent au chapitre 2, les morts restent morts.
4. Ajoutez un événement `mapStart` sur la carte 2 : objectif « Vaincre le Capitaine Brume » + un message du boss.

## Étape 5 — Surcharge des chaînes d'interface (~2 min)

TacticsForge affiche son interface en français ou en anglais (bouton de bascule dans la barre d'outils). Pour personnaliser une chaîne, ajoutez dans `game.json` :

```jsonc
"strings": {
  "fr": { "status.select": "Choisissez votre héros" },
  "en": { "status.select": "Choose your hero" }
}
```

Les clés couvrent tous les textes du runtime (statut, boutons, menus, fiche d'unité, écran de victoire…). Voir `docs/PROJECT_FORMAT.md` pour la liste complète.

## Étape 6 — Les assets (~3 min)

Dans l'onglet **Assets** :

- renseignez les chemins de sprites (`assets/sprites/…`), portraits et icônes — une **prévisualisation** s'affiche à côté de chaque champ ;
- les chemins sont relatifs au dossier du projet : placez vos fichiers dans `games/<projet>/assets/` ;
- un champ vide garde le rendu procédural coloré : les assets sont optionnels.

Utilisez uniquement des assets libres (CC0 ou licence permissive) et documentez-les dans `assets/CREDITS.md`.

## Étape 7 — Exporter et jouer (~2 min)

1. **Onglet Exporter** : téléchargez `game.json` et les cartes, placez-les dans un dossier de projet (ex. `games/mon-jeu/` avec `maps/` et `assets/`).
2. **Onglet Jouer** : testez votre campagne directement dans l'éditeur (le changement de langue y fonctionne aussi). La partie démarre depuis l'écran de titre, qui propose aussi l'option « Brouillard de guerre ».
3. **Build autonome** : `npm run build:game -- games/mon-jeu` génère un `dist-game/` jouable partout (fichier `index.html` unique avec assets intégrés).

## Et ensuite ?

- **Plugins** : `docs/PLUGIN_API.md` pour des commandes d'événement personnalisées.
- **Aller plus loin** : renforts (`reinforcements`), conditions de victoire `survive`/`defend`/`escape`, boutique et points de campagne (`prep`, `shop`, `clearPoints`), événements conditionnels (`conditions`, `when`) — tous documentés dans le format complet.
- **Format complet** : `docs/PROJECT_FORMAT.md`.
- **Feuille de route** : `docs/ROADMAP.md` — la phase 12 apportera les binaires desktop (v1.0).
