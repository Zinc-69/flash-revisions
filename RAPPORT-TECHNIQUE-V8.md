# Rapport technique FLASH 8.0.0

## Base réellement inspectée
La refonte part de l'archive FLASH 7.1.1 fournie dans la conversation. Les tests Node existants ont été exécutés avant modification et passent. Le code est organisé autour de `app.js`, `fsrs6.js`, `fsrs-optimizer.js`, `optimizer-worker.js`, `anki-rng.js`, `exam-campaign.js`, `math-delimiters.js`, `index.html`, `styles.css` et `sw.js`.

## Comparaison à Anki et limites de parité
Le manuel Anki documente des options au-delà de la seule formule FSRS : presets, rétention souhaitée, étapes d'apprentissage/réapprentissage, intervalle maximum, historique de rétention, optimisation et possibilité de rééchelonner les cartes. Le scheduler source répartit les transitions entre états New/Learning/Review/Relearning, gère les cartes suspendues/enterrées, les intervalles anticipés/tardifs, les seuils de leech, les limites de charge et le fuzz.

FLASH 8 conserve le port JavaScript FSRS-6.6.2 de V7.1.1 et son optimiseur JS. Ce n'est pas le crate Rust officiel exécuté dans un WASM ni le scheduler complet d'Anki. Les tests du port et les vecteurs numériques ne démontrent pas une identité comportementale exhaustive. Il serait trompeur de qualifier le moteur de copie parfaite d'Anki. Pour une parité de production, la prochaine étape technique est de compiler/intégrer `fsrs-rs` 6.6.2 en WASM avec sa licence BSD-3-Clause et d'utiliser des fixtures différentielles générées par Anki pour les transitions complètes. Reproduire le scheduler Anki complet demanderait également de traiter presets, options de charge, cartes enterrées, leeches, limites quotidiennes, rééchelonnement et revlog.

## Suspension ajoutée
`card.suspended === true` exclut une carte de la pile normale, de la campagne DS et des sélections de révision blanche. `deck.suspended === true` exclut toutes les cartes du chapitre. Réactivation remet immédiatement les cartes dans les sélections selon leurs échéances conservées. Aucun log ni état FSRS n'est réécrit. Les cartes et chapitres restent visibles dans la bibliothèque.

## Données
Le nom IndexedDB reste `flash-local-v5`, le schéma reste à la version 5 et les nouveaux indicateurs sont des propriétés optionnelles. Pas de migration destructive. Les exports de sauvegarde continuent à transporter les objets cartes et chapitres complets.

## Tests exécutés
- Suite de tests V7.1.1 : FSRS-6, RNG, campagne DS, optimiseur, Worker, MathJax, délimiteurs et ressources PWA.
- Tests V8 ajoutés : suspension réversible, exclusion des cartes suspendues de la file normale et DS, exclusion des chapitres suspendus, non-altération des échéances.
- Vérification ZIP et pré-cache Service Worker.

## Limites non couvertes
Pas d'exécution tactile sur Safari iOS dans cet environnement, pas de test réel du cache PWA sur l'iPhone, pas de comparaison exhaustive de chaque transition contre le binaire Rust Anki. Les tests statiques et Node ne peuvent pas prouver l'absence de tout défaut.
