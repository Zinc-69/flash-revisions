# Journal des versions

## FLASH 7.0.0 — 1 décembre 2026

### Modèle FSRS et planificateur
- Réécriture du noyau FSRS-6 en port JavaScript à précision binary32 aux opérations principales, sur la référence FSRS-RS 6.6.2.
- Correction du calcul de difficulté : la moyenne de retour utilise la difficulté initiale Easy non bornée, comme le modèle de référence.
- Révision des bornes de fuzz, intervalles minimums et arrondis ; ajout des vecteurs de référence FSRS-RS 6.6.2.
- États séparés New, Learning, Review et Relearning, étapes courtes prédéfinies et journal compact, atomique avec la sauvegarde de la carte.
- Campagne DS reconstruite comme projection datée, répétitions prévisionnelles et priorisation quotidienne sans changer les mémoires ou échéances FSRS.
- Pas de plafond de cartes, de durée ou de révisions quotidiennes.

### Mathématiques et IA
- Moteur MathJax 3.2.1 et fontes embarqués pour le fonctionnement hors ligne.
- Attente réelle de `startup.promise`, composition asynchrone séquencée, nettoyage du contenu précédent et avertissement visible en cas d'erreur.
- Convention unique `\(...\)` / `\[...\]`, catalogue de symboles supprimé et prompt IA spécialisé TeX/MathJax.

### Données et interface
- Migration IndexedDB additive du schéma 4 à 5 ; pas de suppression de données.
- Relecture des journaux V6.3 complets pour corriger les mémoires ; préservation des cartes avec historique incomplet.
- Cache PWA versionné `flash-pwa-v7.0.0` ; ressources scientifiques incluses hors ligne.
- Refonte des composants de programme DS, métriques, calendrier prévisionnel et alertes de rendu mathématique.
- Sauvegarde JSON complète conservée.

### Limites connues
- Le scheduler est une implémentation JavaScript indépendante ; ce n'est pas le binaire Rust d'Anki et l'équivalence bit à bit n'est pas revendiquée.
- Pas d'optimiseur personnalisé FSRS, d'Anki load balancer ni de parité complète de toutes les options de decks.
- Les tests sur navigateur iOS réel restent à réaliser.
