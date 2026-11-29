# Installation et mise à jour FLASH 3.0

## Publication
1. Extraire l'archive ZIP sur Windows 11.
2. Ouvrir le dépôt GitHub qui héberge FLASH.
3. Remplacer les fichiers du dépôt par le contenu de ce dossier (le dossier `icons` doit rester à la racine).
4. Commit les changements sur `main`.
5. Dans Settings → Pages, conserver `Deploy from a branch`, `main`, `/(root)`.
6. Attendre le déploiement et ouvrir l'URL HTTPS `https://PSEUDO.github.io/NOM-DU-DEPOT/`.

## Installation iPhone 13 Pro
1. Ouvrir l'URL dans Safari.
2. Attendre le chargement complet.
3. Partager → Sur l'écran d'accueil → Ajouter.
4. Lancer FLASH depuis l'icône. La première ouverture nécessite Internet ; le service worker met en cache les fichiers pour le mode hors ligne.

## Fonctions récentes
- Bibliothèque en trois niveaux : matière, chapitre, cartes.
- La création est accessible depuis la bibliothèque ; l'onglet Créer a été retiré.
- Pile du moment avec ordre mélangé.
- Paramétrage d'un DS : date et périmètre global, matière ou chapitre.
- Révision blanche : une carte ratée revient en fin de file ; une carte réussie sort de la file. Aucune donnée SM-2 n'est modifiée.
- Import FLASH v3 : un bloc peut contenir plusieurs matières et chapitres.

## Stockage et données
Les cartes, médias et paramètres restent dans IndexedDB local au navigateur de l'iPhone. Aucun serveur ne reçoit les cours. Faire régulièrement Paramètres → Exporter une sauvegarde JSON. Ne pas effacer les données du site Safari si l'on souhaite conserver les cartes.

## Mise à jour
Conserver exactement la même URL GitHub Pages. Ne pas supprimer l'application de l'écran d'accueil, ne pas effacer les données Safari. Après le déploiement, ouvrir FLASH avec Internet puis fermer et relancer l'application pour charger la nouvelle version.
