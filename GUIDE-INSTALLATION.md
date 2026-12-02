# Installer / mettre à jour FLASH V7.1 sur iPhone (GitHub Pages)

## Avant toute mise à jour : sauvegarde

1. Ouvre la version actuelle de FLASH à son adresse habituelle.
2. Va dans **Paramètres → Sauvegardes**.
3. Appuie sur **Exporter ma sauvegarde** et conserve le JSON dans l'app Fichiers (et de préférence aussi sur le PC).
4. Vérifie que le fichier téléchargé est présent avant de poursuivre.

Ne supprime pas les données du site dans Safari. Ne change pas l'adresse ou le chemin GitHub Pages si tu veux retrouver la même base IndexedDB.

## Publication depuis Windows 11

1. Télécharge `FLASH-iPhone-PWA-v7.1.0.zip` puis fais clic droit → **Extraire tout…**.
2. Ouvre le dossier extrait. Tu dois voir directement `index.html`, `app.js`, `styles.css`, `fsrs6.js`, `anki-rng.js`, `fsrs-optimizer.js`, `optimizer-worker.js`, `math-delimiters.js`, `exam-campaign.js`, `sw.js`, `manifest.webmanifest`, `icons/` et `vendor/`.
3. Ouvre ton dépôt GitHub Pages (navigateur ou GitHub Desktop).
4. Remplace les anciens fichiers du site par **le contenu** du nouveau dossier. Garde `vendor/`, `icons/` et `tests/`.
5. Vérifie que `index.html` est à la racine publiée et que ces fichiers existent :
   - `vendor/mathjax/tex-chtml-full.js`
   - `vendor/mathjax/output/chtml/fonts/woff-v2/`
   - `optimizer-worker.js`
   - `fsrs-optimizer.js`
6. Commit puis pousse les changements. Attends que GitHub Pages ait publié le commit et ouvre le site sur PC.
7. Ouvre **Paramètres → Stockage** et vérifie que la base locale et le nombre de cartes sont cohérents.

## Mise à jour sur iPhone

1. Ouvre Safari et visite exactement la même URL GitHub Pages qu'avant.
2. Recharge complètement la page. Ferme l'app web installée si elle est encore ouverte, puis rouvre-la.
3. Le Service Worker V7.1 utilise le cache `flash-pwa-v7.1.0` et remplace l'ancien cache à l'activation.
4. Dans FLASH, vérifie matières, chapitres, cartes et médias. Ouvre une carte qui contient les expressions `$a$`, `$a \sim \lambda$`, `$a \ll \lambda$` : elles doivent apparaître comme formules. Vérifie également une carte avec un prix écrit `$2.50` pour éviter une fausse conversion.
5. En mode avion, rouvre ces cartes après leur premier chargement et vérifie que les fontes MathJax restent disponibles.
6. Dans **Paramètres → Planification FSRS**, contrôle que les poids génériques sont actifs. Lance l'optimiseur seulement après avoir accumulé un historique de réponses spacées suffisant ; il ne fonctionne pas sur les révisions blanches.

## Migration des données

- Base : `flash-local-v5` (nom conservé).
- Schéma : reste à 5, aucun upgrade destructif.
- La V7.1 ajoute seulement `fsrsCardId` si un identifiant numérique stable est absent ; il sert à générer le fuzz de manière déterministe.
- Les cartes, médias, chapitres, programmes DS, réglages et journaux sont conservés.
- Les nouveaux poids optimisés se sauvegardent dans `settings.schedulerConfig`; les échéances existantes ne sont pas recalculées automatiquement.

## Dépannage prudent

- Si le site affiche encore les anciennes formules, ferme complètement l'application installée, ouvre l'adresse GitHub Pages dans Safari, recharge-la et vérifie que la version affichée est V7.1.0.
- Si l'optimiseur échoue, les poids précédents restent actifs. Vérifie que le navigateur est en HTTPS, que `optimizer-worker.js` et `fsrs-optimizer.js` sont publiés à la racine et que le site n'est pas en mode fichier local.
- Ne supprime pas les données du site pour « vider le cache » : cela peut effacer tes cartes. Commence par une sauvegarde et une mise à jour de la page / Service Worker.
- Si la base est corrompue, restaure le JSON depuis **Paramètres → Sauvegardes → Importer une sauvegarde**.

## Contrôles finaux

Le projet contient 35 tests Node automatisés ; ils ne sont pas exécutés dans Safari. Après l'installation, le test local **Paramètres → Stockage → Vérifier le stockage** vérifie lecture et écriture IndexedDB. Un essai manuel reste nécessaire pour le rendu MathJax et les contrôles tactiles sur l'iPhone.
