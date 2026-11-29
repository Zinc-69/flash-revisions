# FLASH 4.0

Application de flashcards PWA hors ligne, pensée pour iPhone et installable depuis Safari.

## Fonctions
- Accueil avec une « Pile du moment » qui lance directement la révision.
- Bibliothèque hiérarchique : matière → chapitres → cartes.
- Création manuelle en série et import de gros blocs FLASH v3 multi-matières/multi-chapitres.
- Répétition espacée fondée sur le modèle FSRS-6 : stabilité, difficulté, probabilité de rappel et rétention cible de 90 %.
- Révisions en mini-sessions de 8 cartes maximum. Une carte ne peut apparaître qu'une fois dans une session ; une réponse « Encore » la rend à nouveau disponible 10 minutes plus tard, dans une session ultérieure.
- Plusieurs DS peuvent être programmés et suivis séparément. Chaque DS peut couvrir plusieurs matières et chapitres ; une matière cochée sans chapitre sélectionné signifie toute la matière. Les DS peuvent être supprimés.
- Préparation progressive des DS : une quantité quotidienne est ajoutée à la pile en fonction du nombre de cartes concernées et du temps restant, avec un plafond de 24 cartes de préparation par jour (hors cartes naturellement dues).
- Révision blanche multi-matières / multi-chapitres ; les échecs reviennent à la fin de la file sans modifier FSRS.
- Médias stockés en Blob dans IndexedDB.
- Sauvegarde/restauration JSON locale.
- Service worker hors ligne.

## Algorithme et limites
FLASH 4 applique les équations du modèle FSRS-6 avec les poids de référence publiés et une rétention souhaitée de 90 %. Les 21 poids par défaut sont ceux du modèle FSRS-6 publié ; ils ne sont pas optimisés à partir d'un historique personnel, contrairement à la fonction d'optimisation disponible dans Anki. La planification des DS est une couche distincte : elle ajoute en avance des cartes sélectionnées, mais ne modifie pas artificiellement leur état FSRS. Les mini-sessions de 8 cartes sont un choix d'ergonomie, pas une taille de séance universellement prouvée. Les cartes réussies ne sont pas répétées artificiellement plusieurs fois le même jour ; une carte évaluée « Encore » est reprogrammée à 10 minutes et devient disponible dans une session ultérieure. Les sessions suivantes sont lancées manuellement : l'application n'envoie pas de notifications.

## Stockage
Les cartes, paramètres et médias sont enregistrés dans IndexedDB dans le navigateur de l'appareil. Aucune API distante n'est utilisée pour les données d'étude. Utiliser Paramètres pour vérifier le stockage et exporter une sauvegarde.

## Déploiement gratuit
Publier les fichiers du dossier racine dans un dépôt GitHub public puis activer GitHub Pages sur `main` / `/(root)`. Ouvrir l'URL HTTPS dans Safari iPhone puis Partager → Sur l'écran d'accueil.
