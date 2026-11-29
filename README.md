# FLASH 3.0

Application de flashcards PWA hors ligne, pensée pour iPhone et installable depuis Safari.

## Fonctions
- Accueil épuré avec une grande « Pile du moment ».
- Bibliothèque hiérarchique : matière → chapitres → cartes.
- Création manuelle en série et import de gros blocs FLASH v3 multi-matières/multi-chapitres.
- Révision espacée SM-2 simplifiée, ordre aléatoire.
- Planification d'un DS : date + périmètre matière/chapitres ; quota quotidien calculé selon le nombre de cartes et les jours restants, avec priorité aux cartes les plus fragiles (échecs, faible facilité), sans réécrire leur historique. C'est une planification de préparation, pas un algorithme FSRS.
- Révision blanche : les cartes ratées reviennent en bas de pile ; aucune échéance ni aucun coefficient n'est modifié ; compte rendu des cartes ratées.
- Médias stockés en Blob dans IndexedDB.
- Sauvegarde/restauration JSON locale.
- Service worker hors ligne.

## Stockage
Les cartes, paramètres et médias sont enregistrés dans IndexedDB dans le navigateur de l'appareil. Aucune API distante n'est utilisée pour les données d'étude. Utiliser Paramètres pour vérifier le stockage et exporter une sauvegarde.

## Déploiement gratuit
Publier les fichiers du dossier racine dans un dépôt GitHub public puis activer GitHub Pages sur `main` / `/(root)`. Ouvrir l'URL HTTPS dans Safari iPhone puis Partager → Sur l'écran d'accueil.
