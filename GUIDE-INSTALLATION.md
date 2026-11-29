# Installation et mise à jour FLASH 4.0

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

FLASH 4 utilise une nouvelle base locale `flash-local-v4`. Tu as indiqué ne pas vouloir garder les anciennes cartes : les anciennes données de FLASH 3 ne sont donc pas migrées automatiquement. Les anciennes données restent toutefois dans l'ancien stockage Safari tant que tu ne les effaces pas manuellement ; FLASH 4 ne les lit pas.

## Première installation sur iPhone 13 Pro
1. Ouvre l'URL dans Safari.
2. Attends le chargement complet.
3. Partager → Sur l'écran d'accueil → Ajouter.
4. Lance FLASH depuis l'icône. La première ouverture nécessite Internet ; le service worker met en cache les fichiers pour le mode hors ligne.

## Révisions et DS
- Depuis la page d'accueil, touche directement la grande « Pile du moment » ou son bouton pour commencer la révision sans repasser par la page de configuration.
- Les révisions espacées sont réparties en mini-sessions de 8 cartes maximum. À la fin, FLASH propose une nouvelle mini-session si d'autres cartes sont disponibles.
- « Encore » programme la carte pour 10 minutes plus tard, mais elle ne revient pas en boucle dans la mini-session en cours. Tu peux reprendre une nouvelle mini-session plus tard dans la journée ; les cartes réussies ne sont pas répétées sans raison.
- Dans Réviser, ajoute plusieurs DS. Pour chaque DS, coche une matière pour inclure tous ses chapitres, ou coche uniquement les chapitres voulus. Tu peux combiner plusieurs matières. Ne rien cocher inclut toutes les matières. Supprime un DS avec la croix dans son suivi.
- Pour les révisions blanches, la même sélection multi-matières / multi-chapitres est disponible. Les chapitres sont repliés sous chaque matière : ouvre « Choisir parmi… » pour affiner la sélection.
- Le suivi affiche les DS à venir. Une croix supprime un DS ; en cas d'erreur, supprime-le puis recrée-le avec la bonne date et la bonne portée.

## Stockage et sauvegardes
Les cartes, médias et paramètres restent dans IndexedDB local au navigateur de l'iPhone. Aucun serveur ne reçoit les cours. Fais régulièrement Paramètres → Exporter une sauvegarde JSON. Ne supprime pas les données du site Safari si tu souhaites conserver tes cartes.
