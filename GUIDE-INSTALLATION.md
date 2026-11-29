# FLASH 6.0 — installation et mise à jour

## État de cette livraison

Cette archive est une **étape de consolidation V6**, pas encore une version à considérer comme équivalente à Anki. Elle conserve l'algorithme FSRS-6 simplifié de V5 tout en ajoutant le journal de révision et les améliorations d'interface. Pour une utilisation de production avec une reproduction complète du planificateur Anki, attendre l'intégration et la validation du moteur `fsrs` 6.6.2.

## Publication sur GitHub Pages

1. Extraire l'archive ZIP sur Windows 11.
2. Ouvrir le dépôt GitHub qui héberge FLASH.
3. Remplacer les fichiers du dépôt par **tout le contenu** de cette archive. `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` et `icons/` doivent être à la racine.
4. Commit les changements sur `main`.
5. Dans Settings → Pages, conserver `Deploy from a branch`, `main`, `/(root)`.
6. Après le déploiement, ouvrir l'URL HTTPS du dépôt.

## Mise à jour sur l'iPhone

1. Garde la même URL GitHub Pages.
2. Ouvre l'application dans Safari avec une connexion Internet, laisse la nouvelle version charger, puis ferme-la.
3. Relance l'icône FLASH sur l'écran d'accueil.
4. Vérifie dans Paramètres que la version affichée est FLASH 6.0.

La base IndexedDB conserve le nom `flash-local-v5` et passe du schéma 1 au schéma 2 pour ajouter le journal `reviewLogs`. Les cartes et médias V5 existants sont conservés ; l'historique détaillé ne commence qu'à partir des révisions effectuées avec cette version. Fais une sauvegarde avant toute mise à jour importante.

## Nouveautés visibles

- Suppression d'une matière complète depuis Bibliothèque : la croix supprime tous ses chapitres, cartes, médias et événements de journal après confirmation.
- Suppression de chapitre et de carte toujours disponible.
- Clavier de symboles étendu avec notations structurées LaTeX : place le curseur dans les accolades après insertion d'un indice, d'un exposant, d'une racine ou d'une barre.
- Prompt IA aligné sur la syntaxe du clavier : demander à l'IA de générer les mêmes notations LaTeX.
- Journal de révision local inclus dans les nouvelles sauvegardes JSON.
- Réglage CSS des champs à 16 px minimum sur mobile pour éviter le zoom automatique de Safari iOS.
- Alignement vertical des informations et boutons dans les lignes de DS.

## Pourquoi Safari zoome-t-il quand on touche une zone de texte ?

Sur iPhone, Safari agrandit automatiquement la page lorsqu'un champ de saisie a une taille de texte calculée inférieure à 16 px. FLASH applique maintenant `font-size: 16px` aux champs concernés sur petit écran, ce qui doit empêcher ce zoom sans désactiver le zoom général de la page. Il ne faut pas bloquer le zoom global avec `maximum-scale=1` : cela nuirait à l'accessibilité. Si le phénomène persiste après mise à jour du cache, vérifier les réglages d'accessibilité/zoom de l'iPhone et tester dans Safari, pas uniquement depuis un aperçu intégré.

## Révisions, DS et sauvegardes

- Aucune limite quotidienne ni limite de session n'est ajoutée.
- Les DS restent un mécanisme de préparation distinct de l'état mémoriel FSRS.
- La révision blanche ne modifie pas les échéances FSRS.
- Les cartes, médias, journal et plans de DS sont enregistrés localement dans IndexedDB. Aucune API distante ne reçoit les cours.
- Exporte régulièrement une sauvegarde JSON et conserve-la dans Fichiers ou sur un autre support.

## Limite algorithmique à ce stade

Le journal est maintenant conservé, mais le planificateur n'est pas encore un clone complet du scheduler Anki. Il manque encore l'intégration vérifiée de la bibliothèque de référence `fsrs` 6.6.2, l'état complet New/Learning/Review/Relearning, les étapes d'apprentissage et de réapprentissage configurables, le fuzz identique à Anki et l'optimiseur personnalisé. Ne pas interpréter le journal ajouté comme la preuve que ces fonctions sont déjà opérationnelles.
