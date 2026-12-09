# Changelog FLASH V10.0.0

## Moteur et migration

- Ajout du modèle mémoire FSRS-7 à double trace (34 poids, `stability`, `stabilityFast`, `difficulty`) via un port JavaScript des équations de référence.
- Calcul des intervalles par résolution numérique de la courbe mixte et temps écoulé fractionnaire.
- Conservation de FSRS-6.6.2 pour les cartes V9 dont l'historique n'est pas complet ; conservation de leurs paramètres FSRS-6.
- Rejeu FSRS-7 des historiques complets, en respectant les horodatages fractionnaires. Les journaux sont en lecture seule et les échéances préexistantes ne sont pas reschedulées pendant la migration.
- Refus explicite des états FSRS-7 incomplets : aucune `stabilityFast` n'est synthétisée.
- Le programme DS sélectionne désormais le modèle adéquat carte par carte pendant la phase de compatibilité.
- L'optimiseur FSRS-6 a été retiré du paquet ; l'optimiseur FSRS-7 officiel/WASI n'est pas encore embarqué.

## Produit

- Conservation de la base locale, des médias, des journaux, du programme DS, des suspensions, enterrements, groupes de cartes sœurs et leeches.
- Révision toujours sans plafond quotidien ni limite de session.
- Couche Liquid Glass sur les commandes et la navigation, animations de pression, haptique conditionnelle et prise en compte de `prefers-reduced-motion`.

## Validation

- `node --test tests/*.test.cjs` : 40 tests réussis.
- Archive vérifiée après extraction ; fichiers préchargés du Service Worker présents.
- Pas de test Safari iOS ni de comparaison différentielle au binaire Rust dans cet environnement.
