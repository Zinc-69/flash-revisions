# Guide d'installation — FLASH V10.0.0

## Avant de remplacer V9

1. Ouvre la version actuelle de FLASH.
2. Exporte une sauvegarde JSON depuis les paramètres.
3. Télécharge `FLASH-iPhone-PWA-v10.0.0.zip` et extrais tout son contenu.
4. Remplace les fichiers du dépôt GitHub Pages par le contenu extrait (ne place pas le ZIP lui-même comme fichier du site).
5. Garde exactement la même URL GitHub Pages pour conserver l'accès à la même base locale de Safari.
6. Attends que GitHub Pages ait publié le déploiement, puis ouvre l'URL dans Safari sur l'iPhone.
7. Ferme FLASH et rouvre-le si l'ancienne version reste visible ; le Service Worker V10 possède un nouveau nom de cache.

**Ne supprime pas les données du site dans Safari.** Ne change pas de domaine ou de chemin de base sans avoir d'abord sauvegardé puis vérifié la restauration.

## Contrôle après mise à jour

- Vérifie que tes matières, chapitres, cartes et médias sont présents.
- Dans les réglages, vérifie le statut de migration FSRS : les cartes dont l'historique a passé les contrôles heuristiques peuvent être rejouées en FSRS-7 ; les autres restent en FSRS-6.
- Ouvre une carte mathématique déjà existante et vérifie le rendu de `\(...\)` ainsi que les formules anciennes au format `$...$`.
- Lance une révision d'une carte test et vérifie que la réponse est sauvegardée après fermeture/réouverture.
- Teste une carte suspendue, une carte enterrée et la réactivation.
- Vérifie que la Pile du moment, la campagne DS et la bibliothèque affichent des compteurs cohérents.

## Données et migration

V10 conserve la base IndexedDB `flash-local-v5`, schéma 5. Les échéances existantes ne sont pas recalculées pendant la migration FSRS. Les journaux sont conservés. Une carte V9 qui n'a pas un historique suffisamment complet reste sous FSRS-6 avec son état et ses 21 poids historiques. Ne tente pas de forcer FSRS-7 sur ces cartes en modifiant manuellement leurs propriétés.

## Dépannage

Si l'application affiche un ancien écran, vérifie que tous les fichiers du ZIP ont été publiés, puis ferme et rouvre Safari. Ne supprime pas le stockage du site avant d'avoir une sauvegarde vérifiée.

Si le rendu mathématique signale une erreur, garde la sauvegarde et relève le message exact. Les formules ne doivent pas être recréées : le texte TeX original est conservé.

## Limites de cette version

Le scheduler FSRS-7 et les équations sont portés en JavaScript. Le crate Rust officiel, le scheduler complet Anki et l'optimiseur WASI FSRS-7 ne sont pas inclus. L'optimiseur est donc désactivé ; les poids FSRS-7 génériques sont utilisés. Les cartes V9 au journal incomplet restent en FSRS-6. Une validation réelle sur Safari iOS reste nécessaire.
