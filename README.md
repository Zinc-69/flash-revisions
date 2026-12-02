# FLASH V9.0.0

PWA de flashcards locale et hors ligne, structurée Matière → Chapitre → Cartes.

## Fonctions

- Révision espacée basée sur FSRS-6, avec paramètres personnalisables.
- Programmes DS séparés du scheduler FSRS normal.
- Révisions blanches indépendantes.
- Rendu mathématique MathJax hors ligne et conventions TeX compatibles IA.
- Suspension de chapitres et cartes, enterrement manuel ou automatique, enterrement de cartes sœurs par groupe.
- Détection et gestion des leeches.
- Sauvegardes locales, médias et historiques conservés.
- Interface sombre graphite, surfaces pédagogiques mates et commandes Liquid Glass.
- Pas de plafond de révision quotidien ou de session.

## Données locales

IndexedDB : `flash-local-v5`, schéma 5. Les cartes et médias restent sur l'appareil. Exporter une sauvegarde avant toute mise à jour.

## Installation

Consulter `GUIDE-INSTALLATION-V9.md`.

## Compatibilité Anki — transparence

Le modèle FSRS-6 et plusieurs règles du scheduler sont implémentés dans un port JavaScript. Le crate Rust officiel FSRS et le scheduler complet `rslib` d'Anki ne sont pas exécutés dans cette PWA. La parité bit-à-bit et une identité complète de toutes les fonctions Anki ne sont donc pas revendiquées. Détails et sources : `RAPPORT-TECHNIQUE-V9.md` et `REFERENCES-V9.md`.

## Tests

`node --test tests/*.test.cjs` : 46 tests automatisés réussis au build V9.0.0. Les tests Safari iOS et les tests différentiels contre le binaire Anki restent à effectuer.
