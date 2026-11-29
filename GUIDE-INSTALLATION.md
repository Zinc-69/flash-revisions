# Installation et mise à jour FLASH 5.0

## Publication sur GitHub Pages
1. Extraire l'archive ZIP sur Windows 11.
2. Ouvrir le dépôt GitHub qui héberge FLASH.
3. Remplacer les anciens fichiers du dépôt par **tout le contenu** de ce dossier. Le fichier `index.html` et le dossier `icons` doivent rester à la racine du dépôt.
4. Commit les changements sur `main`.
5. Dans Settings → Pages, conserver `Deploy from a branch`, `main`, `/(root)`.
6. Après le déploiement, ouvrir l'URL HTTPS `https://PSEUDO.github.io/NOM-DU-DEPOT/`.

## Mise à jour sur l'iPhone
1. Garde la même URL GitHub Pages.
2. Ouvre FLASH dans Safari avec une connexion Internet, laisse la page charger, puis ferme-la.
3. Relance l'icône FLASH sur l'écran d'accueil. Le cache hors ligne se met à jour avec la nouvelle version.

FLASH 5 utilise une nouvelle base locale `flash-local-v5`. Les anciennes cartes ne sont pas migrées automatiquement. Les anciennes données restent dans l'ancien stockage Safari tant que tu ne les effaces pas manuellement ; FLASH 5 ne les lit pas.

## Première installation sur iPhone 13 Pro
1. Ouvre l'URL dans Safari.
2. Attends le chargement complet.
3. Partager → Sur l'écran d'accueil → Ajouter.
4. Lance FLASH depuis l'icône. La première ouverture nécessite Internet ; le service worker met en cache les fichiers pour le mode hors ligne.

## Révisions, symboles et DS
- Depuis la page d'accueil, touche directement la grande « Pile du moment » ou son bouton pour commencer la révision sans repasser par la page de configuration.
- La révision espacée n'a ni quota quotidien ni limite de cartes par session : elle charge toutes les cartes dues et celles préparées pour les DS. Tu peux continuer jusqu'à ce que la file soit vide.
- « Encore » programme la carte pour 10 minutes plus tard, mais elle ne revient pas en boucle dans la mini-session en cours. Tu peux relancer la pile plus tard dans la journée ; les cartes réussies ne sont pas répétées sans raison.
- Dans Réviser, ajoute plusieurs DS. Pour chaque DS, coche une matière pour inclure tous ses chapitres, ou coche uniquement les chapitres voulus. Tu peux combiner plusieurs matières. Ne rien cocher inclut toutes les matières. Le bouton « Réviser tout » permet de lancer toutes les cartes du programme du DS, sans attendre la répartition quotidienne. Supprime un DS avec la croix dans son suivi.
- Pour créer manuellement des cartes, ouvre « Afficher / masquer » sous Question ou Réponse pour accéder au clavier de symboles (grecques, ensembles, indices, exposants, opérateurs, unités). Pour les formules plus complexes, utilise LaTeX entre `\( ... \)` ; FLASH le rend localement en MathML.
- Pour les révisions blanches, la même sélection multi-matières / multi-chapitres est disponible. Les chapitres sont repliés sous chaque matière : ouvre « Choisir parmi… » pour affiner la sélection.
- Le suivi affiche les DS à venir. Une croix supprime un DS ; en cas d'erreur, supprime-le puis recrée-le avec la bonne date et la bonne portée.

## Stockage et sauvegardes
Les cartes, médias et paramètres restent dans IndexedDB local au navigateur de l'iPhone. Aucun serveur ne reçoit les cours. Fais régulièrement Paramètres → Exporter une sauvegarde JSON. Ne supprime pas les données du site Safari si tu souhaites conserver tes cartes.


### Mise à jour FLASH 5
Remplace tous les fichiers à la racine du dépôt GitHub Pages par ceux du ZIP FLASH 5.0. Le nom de cache du service worker a changé et la base locale est `flash-local-v5` : l'application démarre sur une base vide, les anciennes cartes FLASH 4 ne sont pas reprises automatiquement.
