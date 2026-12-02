# Changelog FLASH V9.0.0

- Refonte graphique sobre : surfaces de contenu mates, hiérarchie typographique éducative, navigation Liquid Glass.
- Espacement des libellés et aides de sélection du périmètre DS.
- Réglages mobile en une colonne, champs contenus dans le viewport.
- Retour à la vue du chapitre après enregistrement ou annulation de la modification d'une carte.
- États de file séparés : active, suspended, schedBuried, userBuried.
- Enterrement/déterrement manuel, expiration au prochain jour de révision.
- Enterrement automatique des cartes sœurs au sein d'un groupe explicite.
- Réglages d'enterrement des cartes nouvelles, de révision et d'apprentissage interjournalier.
- Détection des leeches et options étiqueter/suspendre.
- Correction : une carte suspendue automatiquement au seuil de leech n'est pas réinsérée dans la session active.
- Règles d'étapes Hard alignées sur les branches du scheduler Anki.
- Graine de fuzz basée sur `CardId.rotate_left(8).wrapping_add(reps)` avec identifiant numérique stable de substitution pour les UUID FLASH.
- Base locale et schéma IndexedDB inchangés.
- 46 tests Node réussis ; pas de test Safari iOS ni de parité native Rust certifiée.
