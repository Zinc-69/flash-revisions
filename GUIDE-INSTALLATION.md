# FLASH 6.2.0 — Guide d'installation et de mise à jour

## Avant toute chose : sauvegarder la V5

Sur l'application FLASH actuellement installée :
1. Ouvre **Paramètres**.
2. Appuie sur **Exporter ma sauvegarde**.
3. Enregistre le fichier JSON dans l'app **Fichiers** de l'iPhone et/ou sur ton PC.

Ne supprime pas l'ancienne application ni les données Safari. La nouvelle version utilise la même base locale sur la même adresse GitHub Pages et réalise une mise à niveau IndexedDB, mais une sauvegarde préalable reste indispensable.

## 1. Préparer les fichiers sur Windows 11

1. Télécharge `FLASH-iPhone-PWA-v6.2.zip`.
2. Clic droit → **Extraire tout…**.
3. Ouvre le dossier extrait. Tu dois voir directement `index.html`, `app.js`, `fsrs6.js`, `styles.css`, `sw.js`, `manifest.webmanifest` et le dossier `icons`.

Ne publie pas le ZIP lui-même et ne place pas les fichiers dans un sous-dossier supplémentaire.

## 2. Remplacer les fichiers sur GitHub Pages

1. Ouvre le dépôt GitHub qui héberge actuellement FLASH.
2. Remplace les anciens fichiers à la racine par ceux de l'archive.
3. Ajoute impérativement `fsrs6.js` : c'est le nouveau moteur de calcul.
4. Remplace aussi `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` et le dossier `icons`.
5. Clique sur **Commit changes** sur la branche publiée (généralement `main`).
6. Dans Settings → Pages, garde la configuration GitHub Pages déjà utilisée (branche et dossier racine actuels).

Le contenu du dossier `tests/` et les fichiers Markdown servent à la vérification et à la documentation ; ils ne sont pas requis pour le site.

## 3. Actualiser l'iPhone

1. Vérifie que le site est publié sur l'URL habituelle.
2. Ouvre cette URL dans **Safari** avec Internet activé.
3. Recharge la page et attends que FLASH 6.2 s'affiche.
4. Ferme Safari puis relance l'icône FLASH sur l'écran d'accueil.
5. Ouvre Paramètres → À propos et vérifie que la version affichée est **FLASH 6.2**.

La version du cache Service Worker a changé (`6.2.0`). Le navigateur doit télécharger les nouveaux fichiers et remplacer son ancien cache. Si l'ancienne version reste affichée, ouvre à nouveau l'URL Safari et recharge ; ne supprime pas immédiatement les données du site, car elles contiennent tes cartes.

## 4. Données existantes

FLASH 6.2 utilise `flash-local-v5`, portée au schéma IndexedDB 3. La mise à niveau conserve les cartes et médias existants de V5 et ajoute un magasin `reviewLogs`. Les révisions réalisées après la mise à jour seront détaillées dans ce journal ; les anciennes statistiques V5 ne peuvent pas être transformées en historique réponse par réponse.

La sauvegarde JSON V3 contient désormais les chapitres, cartes, médias, historique, programmes DS et réglages. L'import accepte aussi les anciens formats V1 et V2.

**Important :** ne change pas le domaine ou le chemin de ton site GitHub Pages pendant la mise à jour. IndexedDB est rattaché à l'origine du site ; si l'URL change, le navigateur verra une autre base locale.

## 5. Vérifications après installation

- Dans Bibliothèque, vérifie la présence de tes matières et chapitres.
- Ouvre un chapitre et vérifie quelques cartes avec médias.
- Dans Paramètres, lance **Vérifier le stockage**.
- Crée un DS de test avec une matière/chapitre, puis supprime-le.
- Vérifie les boutons « Supprimer le chapitre » et « Supprimer la matière » uniquement sur des données de test : ces suppressions sont définitives.
- Ouvre une carte en création et touche le champ texte : Safari ne devrait plus zoomer automatiquement. Le zoom manuel de la page reste autorisé.
- Exporte une sauvegarde de contrôle.

## 6. À propos du zoom iPhone

Safari iOS zoome automatiquement au focus sur certains champs dont la police calculée est inférieure à 16 px. FLASH applique 16 px aux champs éditables sur écrans étroits et appareils tactiles, sans agrandir les titres ou tous les textes de l'interface et sans désactiver le zoom de page. Tu n'as normalement aucun réglage iPhone à modifier.

## 7. Fonctionnement hors ligne

Après le premier chargement en ligne et l'installation du Service Worker, l'application peut ouvrir les fichiers mis en cache et utiliser IndexedDB sans connexion. La publication sur GitHub Pages fournit les fichiers statiques ; elle ne reçoit pas les cartes ni les médias.

Conserve une sauvegarde externe : la suppression des données Safari, la perte de l'appareil ou la suppression des données du site peut effacer la base locale.

## 8. Limites à connaître

Le modèle FSRS-6 et les principales transitions de révision sont portés en JavaScript, mais FLASH n'est pas un clone complet de toutes les fonctions avancées d'Anki. L'optimiseur personnalisé n'est pas activé. Le parseur mathématique n'est pas un moteur LaTeX intégral. Enfin, les tests statiques et logiques ne remplacent pas une validation physique de Safari sur ton iPhone ; ce test doit être fait après l'installation.
