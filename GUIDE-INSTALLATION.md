# FLASH 6.3.0 — Guide d'installation et de mise à jour

## 1. Sauvegarder la V5 / V6.2

Dans FLASH : **Paramètres → Exporter ma sauvegarde**. Enregistre le JSON dans Fichiers sur l'iPhone et/ou sur ton PC. Ne supprime pas les données Safari.

## 2. Préparer l'archive sous Windows 11

1. Télécharge `FLASH-iPhone-PWA-v6.3.0.zip`.
2. Clic droit → **Extraire tout…**.
3. Vérifie que `index.html`, `app.js`, `fsrs6.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, `icons/` et `vendor/mathjax/` sont à la racine du dossier extrait.
4. Ne publie pas le ZIP lui-même et ne place pas le contenu dans un sous-dossier supplémentaire.

## 3. Remplacer les fichiers sur GitHub Pages

1. Ouvre le dépôt GitHub qui héberge FLASH.
2. Remplace les fichiers du site à la racine par **tout le contenu** de l'archive.
3. Ajoute impérativement `vendor/mathjax/` avec le fichier JavaScript et le dossier de polices. Sans ce dossier, le rendu des formules et le fonctionnement hors ligne ne seront pas complets.
4. Ajoute `tests/` et les documents Markdown si tu souhaites conserver le projet documenté ; ils ne sont pas requis pour le site.
5. Enregistre les modifications avec **Commit changes** sur la branche publiée. Conserve la configuration GitHub Pages actuelle.

## 4. Actualiser l'iPhone

1. Ouvre l'URL GitHub Pages habituelle dans Safari avec Internet activé.
2. Recharge la page et attends que les fichiers se chargent.
3. Ferme l'application web, puis relance l'icône FLASH sur l'écran d'accueil.
4. Ouvre **Paramètres → À propos** et vérifie **FLASH 6.3.0**.
5. Dans Paramètres, lance **Vérifier le stockage**.

Le cache Service Worker a changé vers `flash-pwa-v6.3.0`. Il remplace l'ancien cache à l'activation du nouveau Service Worker. Si l'ancienne version reste visible, rouvre l'URL Safari et recharge ; ne supprime pas les données du site pour forcer la mise à jour.

## 5. Données existantes et migration

FLASH conserve le nom de base `flash-local-v5` et passe le schéma IndexedDB de 3 à 4. La migration ajoute/vérifie les index du journal de révision sans effacer les cartes, matières, chapitres, médias ni réglages. Garde la même origine et le même chemin GitHub Pages : IndexedDB est lié à l'origine du site. Une sauvegarde préalable reste indispensable.

La sauvegarde JSON exporte les cartes, médias, chapitres, journaux, programmes DS et paramètres. L'import accepte les versions historiques documentées dans l'application.

## 6. Contrôles fonctionnels après installation

- Vérifie les matières, chapitres, cartes et médias existants.
- Dans un chapitre de test, vérifie que le nombre « disponible(s) maintenant » correspond au bouton de révision ; le bouton est désactivé si aucune carte n'est due.
- Lance une révision et vérifie que les nouvelles cartes proposent bien **Encore, Difficile, Bien et Facile** après affichage de la réponse.
- Programme un DS de test, vérifie le nombre de cartes du programme et le nombre « à revoir maintenant », puis supprime ce DS.
- Teste les formules `\(\overline{\mathbb{Z}}_n\)` et `\[\begin{aligned}u_{n+1}&=u_n+r\\v&=\mathrm{m}\cdot\mathrm{s}^{-2}\end{aligned}\]`.
- Vérifie la création, la modification, la suppression d'une carte, puis l'export d'une nouvelle sauvegarde.

Évite de tester les suppressions de matière/chapitre sur tes vraies données : elles sont définitives et suppriment aussi les cartes, médias et historiques associés.

## 7. Zoom automatique iPhone

Safari iOS zoome automatiquement au focus sur certains champs dont la police calculée est inférieure à 16 px. FLASH applique 16 px aux champs éditables sur écrans tactiles/étroits, sans agrandir toute l'interface ni désactiver le zoom manuel de page. Tu n'as normalement aucun réglage iPhone à modifier.

## 8. Mode hors ligne

Après le premier chargement en ligne et l'installation du Service Worker, les fichiers de l'application, MathJax et ses polices sont mis en cache. Les cartes et médias restent dans IndexedDB. Le site GitHub Pages ne reçoit aucune carte ni aucun média. Conserve une sauvegarde externe : effacer les données Safari ou les données du site peut supprimer la base locale.

## 9. Limites honnêtes

Le moteur FSRS-6.6.2 est un port JavaScript des équations et des principales transitions du scheduler Anki. Les poids de référence sont utilisés ; l'optimiseur personnel FSRS n'est pas encore intégré. La parité de toutes les fonctions périphériques d'Anki n'est pas revendiquée. Les tests automatisés sont passés, mais la migration IndexedDB réelle, les médias et l'expérience tactile doivent être confirmés sur ton iPhone.
