# FLASH 6.0 — chantier de consolidation

Application de flashcards PWA locale, installable sur iPhone depuis Safari et déployable gratuitement sur GitHub Pages.

## Fonctionnalités conservées depuis FLASH 5

- Accueil avec la grande carte « Pile du moment » qui lance directement la révision.
- Bibliothèque hiérarchique Matière → Chapitre → cartes.
- Création manuelle en chaîne et import texte multi-matières / multi-chapitres.
- Cartes avec texte, liens, images, audio et vidéo stockés localement.
- Gestion de plusieurs DS, sélection multi-matières / multi-chapitres, révision de tout le programme et révision blanche.
- Révisions sans plafond quotidien et sans limite de taille de session.
- Statistiques dans Paramètres, sauvegarde/restauration JSON et mode hors ligne.
- Prompt IA pour traiter un cours complet ou une partie ciblée, générer synthèses, propriétés, méthodes et exercices corrigés.

## Changements de cette étape V6

- Ajout d'un journal de révision append-only dans IndexedDB, avec index par carte et date. Chaque réponse enregistre la note, l'heure, le temps écoulé, les états avant/après, la probabilité de rappel estimée, l'intervalle et le modèle utilisé. Les champs du journal sont compacts (`c`, `t`, `g`, `e`, `s0`, `d0`, etc.). L'écriture du journal et de l'état de la carte se fait dans une même transaction IndexedDB.
- Le journal est inclus dans les nouvelles sauvegardes JSON. L'import reste compatible avec les sauvegardes V1 et V2.
- Suppression d'une matière entière depuis la bibliothèque et suppression d'un chapitre depuis sa page de détail, avec leurs cartes, médias et historique ; la suppression d'une carte conserve aussi sa cohérence avec le journal.
- Clavier scientifique élargi : alphabet grec, opérateurs, ensembles, notations de maths expertes, indices/exposants éditables, racines, vecteurs, sommes, limites, intégrales et unités SI avec produits et puissances négatives.
- Le clavier insère les notations LaTeX structurées, pas seulement des glyphes Unicode en indice/exposant. Les champs de saisie acceptent ainsi la même syntaxe que celle demandée au générateur IA.
- Correction du zoom automatique Safari iOS : les champs de saisie passent à 16 px minimum sur petit écran.
- Recentrage vertical des textes et actions dans les lignes de suivi des DS.
- Version du cache Service Worker portée à 6.0.0.

## Point algorithmique — transparence indispensable

Cette étape ajoute le journal nécessaire à une future reproduction fidèle du planificateur Anki, mais **le moteur de planification de la V5 n'a pas encore été remplacé par le moteur complet d'Anki**. Les formules FSRS-6 principales restent présentes avec les poids de référence et une rétention cible de 90 %, mais le moteur actuel conserve encore son fuzz simplifié, ses états d'apprentissage/réapprentissage simplifiés et l'absence d'optimiseur personnel. Il ne faut donc pas présenter cette version comme une équivalence complète à Anki.

La référence Anki vérifiée dans son dépôt utilise la bibliothèque Rust `fsrs` version `6.6.2` et les constantes FSRS-6. Le code Anki distingue notamment les états New, Learning, Review et Relearning ; les étapes d'apprentissage et de réapprentissage restent des politiques de planification à respecter en plus des équations de mémoire. La bibliothèque `ts-fsrs` v6.0.1 est une autre option maintenue, mais son planificateur par défaut utilise FSRS-7 : il ne doit pas être choisi par défaut si l'objectif est de reproduire précisément le modèle FSRS-6 utilisé par Anki.

Pour finaliser l'équivalence Anki, il reste à intégrer ou porter et tester la version de référence `fsrs` 6.6.2 : transitions exactes des états, gestion des étapes, calculs et arrondis, fuzz/seed, historique compatible avec le calcul mémoire, et tests de comparaison sur des cas de référence. L'optimisation personnelle devra être locale et ne pourra être activée qu'après collecte suffisante d'un historique fiable. Les DS doivent rester une couche séparée qui modifie l'ordre de présentation ou crée des séances de préparation, jamais les états FSRS eux-mêmes.

## Stockage et compatibilité

- Base IndexedDB conservée sous le nom `flash-local-v5`, montée au schéma 2 pour ajouter `reviewLogs` sans effacer les cartes existantes.
- Aucun serveur de données ni API distante.
- Les médias restent des Blob dans IndexedDB.
- Les anciennes sauvegardes FLASH V1 restent importables ; les nouvelles sauvegardes incluent le journal.

## Déploiement

Publier tous les fichiers de ce dossier à la racine du dépôt GitHub Pages. Conserver `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` et `icons/` au même niveau.
