# Installer FLASH V7 sur iPhone (GitHub Pages)

## Avant la mise à jour : sauvegarde

1. Ouvre ta version actuelle de FLASH à son adresse habituelle.
2. Va dans **Paramètres → Sauvegardes**.
3. Appuie sur **Exporter ma sauvegarde** et conserve le fichier JSON dans l'app Fichiers (idéalement aussi sur ton PC).
4. Vérifie que le fichier téléchargé est présent avant de continuer.

Ne supprime pas les données du site dans Safari. Ne change pas l'adresse ou le chemin GitHub Pages existant si tu veux retrouver la même base IndexedDB.

## Publication depuis Windows 11

1. Télécharge `FLASH-iPhone-PWA-v7.0.0.zip` puis fais clic droit → **Extraire tout…**.
2. Ouvre le dossier extrait. Tu dois voir directement `index.html`, `app.js`, `styles.css`, `fsrs6.js`, `exam-campaign.js`, `sw.js`, `manifest.webmanifest`, `icons/` et `vendor/`.
3. Ouvre le dépôt du site GitHub Pages dans ton navigateur ou avec GitHub Desktop.
4. Remplace les anciens fichiers du site par **le contenu** du nouveau dossier. Garde tous les dossiers `vendor/`, `icons/` et `tests/`.
5. Contrôle avant commit que `index.html` est à la racine publiée, et que `vendor/mathjax/tex-chtml-full.js` existe.
6. Commit puis pousse les changements. Attends que GitHub Pages ait publié le commit et ouvre le site sur PC.
7. Ouvre **Paramètres → Stockage** et vérifie que la base locale se charge et que le nombre de cartes est cohérent.

## Mise à jour sur iPhone

1. Ouvre Safari et visite exactement la même URL GitHub Pages qu'avant.
2. Recharge complètement la page. Ferme l'app web installée si elle est encore ouverte, puis rouvre-la.
3. Le Service Worker V7 utilise le cache `flash-pwa-v7.0.0` et remplace les anciens caches à l'activation.
4. Dans FLASH, vérifie les matières, chapitres, cartes et médias. Ouvre quelques cartes avec des formules pour vérifier MathJax hors ligne après le premier chargement.
5. Dans Paramètres, contrôle la présence de la sauvegarde et l'état IndexedDB.
6. Si tout est correct, réinstalle éventuellement l'icône d'écran d'accueil : Safari → Partager → Sur l'écran d'accueil. Il n'est normalement pas nécessaire de supprimer l'ancienne icône.

## Migration des données

- Base : `flash-local-v5` (nom conservé).
- Schéma : 4 → 5 ; migration additive des index `reviewLogs.byCard` et `reviewLogs.byReviewedAt`.
- Les stores existants ne sont pas supprimés. Les cartes, médias, chapitres, DS, réglages et journaux sont conservés.
- Les mémoires V6.3 avec journal complet sont recalculées avec le correctif de difficulté FSRS. Les mémoires dont le journal est incomplet sont préservées sans reconstitution fictive.

La migration est conçue pour être non destructive, mais aucun changement de base ne doit être considéré comme remplaçant une sauvegarde indépendante.

## Si une formule ne s'affiche toujours pas

La version contient le moteur MathJax et ses fontes en local. Vérifie que les dossiers suivants sont bien publiés :

- `vendor/mathjax/tex-chtml-full.js`
- `vendor/mathjax/output/chtml/fonts/woff-v2/`

Le format à saisir est `\( formule \)` en ligne ou `\[ formule \]` en formule isolée. Les anciens formats `$...$` / `$$...$$` ne sont volontairement pas reconnus. En cas d'échec de MathJax, FLASH affiche maintenant un avertissement au lieu de laisser silencieusement le texte brut.

## Dépannage prudent

Si la page ne se charge pas, commence par fermer et rouvrir FLASH et vérifier la publication GitHub Pages. N'efface pas « Données de site » dans Safari : cette action supprimerait IndexedDB et les médias locaux. Si la base est corrompue, restaure d'abord la sauvegarde JSON via **Paramètres → Sauvegardes → Importer une sauvegarde**.

