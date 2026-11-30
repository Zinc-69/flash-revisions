# CHANGELOG — FLASH 6.3.0

## Corrections majeures

- Synchronisation des compteurs de cartes disponibles avec la file réelle de révision.
- Correction du lancement direct d'une session depuis un chapitre.
- Les cartes avancées par la couche DS, même si leur `dueAt` FSRS normal est futur, sont maintenant accessibles depuis la Pile du moment et les chapitres.
- La file de révision récupère les nouvelles cartes qui deviennent disponibles pendant une étape d'apprentissage en attente.
- Les programmes DS vides désactivent l'action « Réviser tout ».
- Le seuil DS utilise le dernier jour entier sûr, sans arrondi tardif.

## Algorithme et stockage

- Port JavaScript FSRS-6, référence de dépendance Anki `fsrs` 6.6.2, quatre notes et étapes d'apprentissage/réapprentissage par défaut.
- Mise à jour des intervalles de graduation Easy et des facteurs d'aisance hérités selon les transitions du scheduler Anki.
- Journal compact transactionnel ; historique complet non chargé en mémoire au démarrage.
- Migration IndexedDB de schéma 3 vers 4, index du journal vérifiés.
- Suppression des cartes et journaux par transaction groupée.

## Mathématiques et IA

- Suppression complète du catalogue de symboles manuel.
- Intégration hors ligne de MathJax 3.2.1, paquets AMS, mathtools, physics et mhchem, polices locales.
- Prompt Lilia plus court, plus strict, sans plafond arbitraire de quatre cartes.

## Interface

- Barre inférieure Liquid Glass flottante, Pile du moment interactive avec traitement verre discret.
- Typographie et textes secondaires harmonisés, taille minimale de 11 px pour les libellés.
- Champs éditables à 16 px sur appareils tactiles ; zoom manuel conservé.

## Limites restantes

- Optimiseur personnel FSRS non intégré ; le WASM officiel consulté dépend de FSRS 6.6.0, alors qu'Anki épingle 6.6.2.
- Tests de migration IndexedDB et de rendu tactile à réaliser sur un vrai iPhone/Safari.
