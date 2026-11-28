# Politique d'assets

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
