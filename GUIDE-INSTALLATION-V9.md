# Installer FLASH V9.0.0 — Windows 11 / GitHub Pages / iPhone

## Avant toute chose

1. Ouvre ta version actuelle de FLASH.
2. Exporte une sauvegarde JSON depuis les paramètres.
3. Conserve cette sauvegarde sur ton PC.
4. Ne supprime pas les données du site dans Safari : FLASH stocke les cartes et médias dans IndexedDB sur l'appareil.

## Remplacer les fichiers sur GitHub

1. Télécharge `FLASH-iPhone-PWA-v9.0.0.zip`.
2. Dans Windows, clic droit → Extraire tout.
3. Ouvre le dépôt GitHub qui publie ton site Pages.
4. Remplace l'ensemble des anciens fichiers publiés par le contenu extrait du ZIP. Ne place pas le dossier parent du ZIP à l'intérieur du dépôt : `index.html` doit rester à la racine du site.
5. Vérifie que le commit contient au minimum `index.html`, `app.js`, `styles.css`, `sw.js`, `anki-queue.js`, `anki-rng.js`, `fsrs6.js`, `fsrs-optimizer.js`, `optimizer-worker.js`, `exam-campaign.js`, `math-delimiters.js`, `vendor/`, `icons/` et les fichiers de manifeste.
6. Garde exactement la même URL GitHub Pages pour retrouver l'IndexedDB existante.
7. Attends que GitHub Pages ait publié le commit, puis ouvre l'URL dans Safari.

## Actualiser l'iPhone

1. Ferme complètement l'application installée.
2. Ouvre l'URL dans Safari.
3. Recharge la page et laisse le nouveau Service Worker s'installer.
4. Rouvre FLASH depuis l'icône ou Safari.
5. Vérifie une carte, un chapitre, un DS et les réglages avant de supprimer l'ancienne sauvegarde.

La version V9 conserve la base `flash-local-v5` et le schéma IndexedDB 5. Les nouveaux champs de suspension/enterrement/groupe sont ajoutés aux objets de cartes ; aucune remise à zéro n'est prévue.

## Si une page blanche apparaît

- Ne vide pas les données du site.
- Rouvre l'URL dans Safari après avoir vérifié que les fichiers du commit sont à la racine.
- Si nécessaire, restaure les anciens fichiers du site puis réimporte la sauvegarde JSON dans une installation dont l'URL est la même.
- En cas d'erreur, conserve la sauvegarde et le message exact.

## Important sur Anki

V9 reste une implémentation JavaScript locale alignée sur plusieurs comportements d'Anki/FSRS. Elle n'embarque pas le scheduler Rust officiel complet d'Anki et n'est pas certifiée bit-à-bit identique. Voir `RAPPORT-TECHNIQUE-V9.md`.
