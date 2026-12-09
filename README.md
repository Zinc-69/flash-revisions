# FLASH V10.0.0

PWA de flashcards locale et hors ligne, structurée Matière → Chapitre → Cartes. V10 introduit FSRS-7 (double trace, temps fractionnaire) pour les nouvelles cartes et pour les cartes V9 dont l'historique complet peut être rejoué.

## Fonctions

- Modèle mémoire FSRS-7 à 34 paramètres et deux stabilités (lente et rapide), port JavaScript des équations de référence.
- Compatibilité de transition FSRS-6.6.2 pour les cartes V9 dont l'historique est incomplet ; poids historiques conservés.
- Migration sans inventer `stabilityFast` et sans modifier les journaux historiques ou les échéances.
- Programme DS indépendant du calendrier FSRS, sans quota journalier ni limite de session.
- Révisions blanches indépendantes.
- Rendu mathématique MathJax hors ligne et conventions TeX compatibles IA.
- Suspension de chapitres et cartes, enterrement manuel ou automatique, enterrement de cartes sœurs par groupe.
- Détection et gestion des leeches.
- Sauvegardes locales, médias et historiques conservés.
- Interface sombre graphite, surfaces pédagogiques mates et commandes Liquid Glass animées.
- Retour haptique facultatif lorsque le navigateur expose `navigator.vibrate`; aucune vibration n'est promise sur Safari iOS si l'API n'est pas prise en charge.

## Données locales

IndexedDB : `flash-local-v5`, schéma 5. La base et les données de V9 sont conservées. Exporter une sauvegarde JSON avant toute mise à jour.

## Compatibilité et limites

Le moteur FSRS-7 est un port JavaScript des équations de référence, et non le crate Rust officiel, ni le scheduler complet `rslib` d'Anki. L'optimiseur FSRS-7 officiel/WASI n'est pas embarqué ; les poids génériques FSRS-7 sont donc actifs pour les cartes FSRS-7. L'ancien optimiseur FSRS-6 n'est pas réutilisé.

Les cartes V9 avec historique intégralement vérifiable peuvent être rejouées en FSRS-7 avec les horodatages réels. Les historiques incomplets restent sur FSRS-6 et conservent les poids 21 dimensions de la migration. Ce choix évite de fabriquer une trace rapide impossible à déduire d'un simple état FSRS-6.

L'application ne revendique pas une parité bit-à-bit ou fonctionnelle totale avec Anki. En particulier, le PRNG de fuzz utilise un identifiant numérique stable de substitution pour les UUID FLASH ; l'identité des tirages avec une collection Anki donnée n'est pas garantie.

Sources et différences : `RAPPORT-TECHNIQUE-FLASH-V10.md` et `REFERENCES-V10.md`.

## Installation

Consulter `GUIDE-INSTALLATION-V10.md`.

## Tests automatisés

À la construction V10.0.0 : `node --test tests/*.test.cjs` — 40 tests réussis. Les tests de navigateur réel, Safari iOS et les comparaisons différentielles contre le crate Rust officiel restent à effectuer.
