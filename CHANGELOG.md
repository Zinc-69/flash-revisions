## 7.1.1 — correctif de démarrage MathJax

- Correction de la configuration MathJax : `tex-chtml-full.js` ne charge pas l’extension `physics` ; elle était pourtant déclarée dans `tex.packages`, ce qui pouvait faire échouer le démarrage du moteur.
- Retrait de `physics` de la liste des packages actifs. Les extensions `mathtools` et `mhchem` restent disponibles via le bundle full.
- Incrément du cache Service Worker et des versions de ressources vers 7.1.1 pour forcer le renouvellement des fichiers.
- Aucune modification des cartes ni du schéma IndexedDB.

# Journal des versions

## FLASH 7.1.0 — 1 décembre 2026

### Correctif mathématique urgent
- Reproduction du défaut observé sur la carte de diffraction : les délimiteurs `$a$`, `$a \sim \lambda$` et `$a \ll \lambda$` étaient affichés littéralement.
- `math-delimiters.js` normalise maintenant `\(...\)`, `\[...\]`, `$$...$$` et les paires `$...$` dont le contenu ressemble à une formule.
- Protection des dollars de prix usuels et des dollars échappés ; MathJax n'active toujours pas globalement les délimiteurs dollar.
- Ajout des tests pour les trois formules de la capture, les formules numériques et les montants.

### Fuzz Anki
- Ajout de `anki-rng.js` : seed expansion `seed_from_u64`, ChaCha12 et conversion `f32` de la version `rand` référencée par le code Anki étudié.
- Chaque carte reçoit un entier 64 bits stable dérivé de son UUID FLASH ; ce surrogate est sauvegardé et ne change pas au rechargement.
- Le fuzz utilise `fsrsCardId + totalReviews`, avec les bornes et protections d'intervalle du scheduler étudié.
- Limite clairement documentée : les identifiants FLASH ne sont pas les CardId Anki ; mêmes primitives et mêmes règles ne veulent donc pas dire mêmes tirages pour chaque carte.

### Optimiseur FSRS personnel
- Activation du module `fsrs-optimizer.js`, qui existait dans le répertoire V7 mais n'était pas chargé par la page.
- Intégration dans Paramètres, exécution locale dans `optimizer-worker.js`, filtrage des révisions blanches, filtre temporel d'historique et persistance des 21 poids.
- Les poids optimisés sont utilisés par le scheduler, l'estimation du rappel et le programme DS.
- Le nombre d'étapes de réapprentissage sélectionné est transmis à l'optimiseur et utilisé pour borner les paramètres court-terme.
- Affichage du log-loss avant/après si une optimisation complète a été produite ; ajout du retour aux poids génériques.
- Les optimisations échouées ou insuffisamment étayées ne remplacent pas le profil actif.
- Limite documentée : adaptation JavaScript de FSRS-RS 6.6.2 ; pas le binaire Rust officiel ni résultat garanti bit à bit.

### Données, cache et tests
- Migration additive : IndexedDB reste schéma 5 ; aucun store ni historique supprimé.
- `fsrsCardId` est ajouté si manquant, sans invalider les cartes ou échéances existantes.
- Cache PWA versionné `flash-pwa-v7.1.0`, scripts et Worker locaux pré-cachés.
- Tests automatisés : **35 réussis, 0 échec** au dernier passage, dont deux tests de transmission Worker des paramètres d’optimisation.

## FLASH 7.0.0 — 1 décembre 2026

- Base FSRS-6 avec les poids de référence 6.6.2 ; planificateur et états New/Learning/Review/Relearning indépendants.
- Campagne DS prévisionnelle et révision blanche indépendante.
- MathJax 3.2.1 et premier rendu dynamique.
- Migration IndexedDB de schéma 4 à 5.
