# FLASH 6.2.0

FLASH est une PWA de flashcards en français, installable depuis Safari sur iPhone et publiable gratuitement sur GitHub Pages. Les cartes, médias, réglages, programmes de DS et journaux sont conservés dans IndexedDB sur l'appareil. Aucun backend, compte externe ou API de données n'est requis.

## Fonctionnalités

- Accueil avec la grande carte « Pile du moment », qui lance directement une session.
- Navigation Accueil / Réviser / Bibliothèque avec barre inférieure Liquid Glass.
- Bibliothèque Matière → Chapitre → Cartes, avec suppression d'un chapitre ou d'une matière.
- Création manuelle en chaîne, import texte multi-matières/chapitres et prompt Lilia.
- Cartes contenant texte, liens, images, audio et vidéo locaux.
- Aucune limite quotidienne ni limite de session.
- Scheduler basé sur les équations FSRS-6 (référence Anki `fsrs` 6.6.2), états new/learning/review/relearning, étapes courtes, dispersion des intervalles et journal détaillé.
- Plusieurs programmes de DS, sélections multi-matières/chapitres, cible de rétention propre au DS et « Réviser tout ».
- Révision blanche : échecs en fin de file, réussite = carte validée, sans modifier FSRS.
- Clavier mathématiques/physique avec indices, exposants, ensembles, vecteurs, opérateurs et unités SI.
- Statistiques, réglages de rétention, sauvegarde/restauration dans Paramètres.
- Service Worker et cache hors ligne.

## Modèle FSRS : transparence

`fsrs6.js` est un port JavaScript du modèle FSRS-6 et des équations du crate Rust `fsrs` 6.6.2 utilisé par Anki. Il utilise les 21 poids de référence. Le flux principal des états Anki (New/Learning/Review/Relearning) et les étapes habituelles est implémenté dans `app.js`.

Ce n'est pas un clone complet du scheduler Anki dans toutes ses fonctions avancées ni une égalité bit à bit avec la version Rust. Le moteur utilise la précision `Number` de JavaScript. L'optimiseur personnalisé FSRS n'est pas inclus : les poids restent ceux de référence, et le journal détaillé permet de collecter l'historique pour un éventuel entraînement local ultérieur.

La préparation DS est une extension FLASH séparée : elle estime la rétention à la date du DS, puis avance les cartes qui risquent de passer sous la cible. Elle ne modifie pas la stabilité/difficulté ni l'échéance FSRS normale. Le bouton « Réviser tout » d’un DS peut présenter une fois les cartes du programme même si leur échéance normale est plus tardive ; après réponse, les étapes courtes de réapprentissage restent appliquées.

## Données locales et mise à niveau

- Base : `flash-local-v5`, version IndexedDB 3. Elle préserve les anciens magasins de cartes, matières/chapitres et paramètres, et ajoute `reviewLogs`.
- Les nouvelles révisions sont historisées avec des champs courts et indexés.
- Une sauvegarde JSON inclut cartes, médias, historique, plans DS et réglages.
- L'historique détaillé ne peut commencer qu'au moment du déploiement V6 ; les compteurs V5 ne contenaient pas les réponses anciennes.

**Avant la première mise à jour :** exporter une sauvegarde depuis Paramètres et conserver le fichier dans Fichiers ou sur le PC.

## Fichiers à publier

Publier à la racine du dépôt GitHub Pages tous les éléments de l'archive :

- `index.html`
- `app.js`
- `fsrs6.js`
- `styles.css`
- `sw.js`
- `manifest.webmanifest`
- `icons/`

Les dossiers `tests/` et les documents Markdown peuvent être conservés dans le dépôt ; ils ne sont pas nécessaires au fonctionnement de l'application.

## Tests locaux

Avec Node.js 22 ou version récente :

```bash
node --check app.js
node --check fsrs6.js
node --check sw.js
node --test tests/*.test.cjs
```

Les tests ciblent les équations FSRS-6, les bornes fuzz, les transitions principales, les règles DS, les notations mathématiques et le parseur d'import FLASH.

## Limites connues

- Pas d'optimiseur personnel FSRS.
- Pas de clone intégral des fonctions périphériques avancées d'Anki.
- Le rendu LaTeX utilise un parseur MathML local limité ; pas tous les environnements/macros LaTeX.
- Safari sur iPhone doit encore être testé physiquement pour la migration IndexedDB, le tactile, la sauvegarde et le cache PWA.

Voir `RAPPORT-AUDIT-V6.md`, `GUIDE-INSTALLATION.md` et `FORMAT-FLASH.md`.
