# FLASH V10.0.0 — rapport de réflexion, intégration et validation

**Date :** 9 décembre 2026  
**Base auditée :** archive FLASH V9.0.0 et rapport `RAPPORT-AUDIT-FLASH-V9-FSRS7.md`  
**Cible mémoire :** FSRS-7 (34 paramètres) pour nouvelles cartes et cartes migrables  
**Compatibilité héritée :** FSRS-6.6.2 conservé pour les cartes V9 dont l'historique est incomplet

## 1. Résumé exécutif

V10 ajoute un moteur JavaScript indépendant reprenant les équations publiques FSRS-7 à double trace, avec 34 poids de référence, un temps écoulé fractionnaire et un calcul numérique de l'intervalle. Le scheduler FLASH distribue désormais les cartes entre FSRS-7 et FSRS-6 selon le modèle attaché à chaque carte.

La migration ne fabrique pas une seconde stabilité pour une ancienne carte FSRS-6. Quand les journaux de révision répondent à des critères heuristiques de complétude, FLASH rejoue la séquence des notes et horodatages dans FSRS-7. Quand ces critères ne sont pas remplis, l'état mémoire, la date d'échéance et les 21 anciens poids sont conservés et la carte reste sous FSRS-6. Les journaux d'origine ne sont pas modifiés.

**Ce qui est livré :** moteur FSRS-7 à équations de référence, coexistence FSRS-6/7, migration prudente, dispatch pour le programme DS, mise à jour des ressources hors ligne, documentation, tests Node et archive PWA.

**Ce qui n'est pas revendiqué :** V10 n'embarque pas le crate Rust officiel FSRS-RS, le scheduler `rslib` d'Anki, ni l'optimiseur officiel WASI. Ce n'est donc pas une copie certifiée du scheduler Anki et les tests ne prouvent pas une parité bit-à-bit.

## 2. Audit de V9 utilisé comme point de départ

Le rapport V9 décrivait un moteur FSRS-6 en JavaScript : état mémoire `(stability, difficulty)`, 21 poids, un scheduler applicatif et un optimiseur FSRS-6 séparé. Il identifiait des limites importantes : absence de deuxième trace rapide, optimiseur indépendant du binding Rust, historique local non nécessairement complet, identifiants FLASH distincts des identifiants Anki et différences possibles dans les détails de file.

Le dépôt principal d'Anki consulté épingle `fsrs = 6.6.2` dans son `Cargo.toml`. FSRS-7 est la nouvelle cible de FLASH demandée dans le projet, mais ce choix ne signifie donc pas que FLASH utilise désormais le modèle embarqué actuellement dans Anki. Source : https://github.com/ankitects/anki/blob/main/Cargo.toml (dépendance `fsrs` visible dans le workspace).

## 3. Modèle FSRS-7 dans V10

### 3.1 État et paramètres

Chaque carte FSRS-7 possède trois variables mémoire :

- `stability` : trace lente, exprimée en jours ;
- `stabilityFast` : trace rapide, exprimée en jours ;
- `difficulty` : difficulté bornée de 1 à 10.

Le moteur possède 34 paramètres génériques FSRS-7. Les stabilities sont bornées dans `[0.0001, 36500]`. Le nom « rapide » ou « lent » désigne les composantes du modèle et ne garantit pas que la stabilité rapide soit toujours numériquement inférieure à la lente.

### 3.2 Initialisation d'une carte

Pour une première réponse de grade `G` :

`S_s = clamp(w[G-1])`  
`S_f = clamp(0.8 × S_s)`  
`D = clamp(w4 − exp(w5 × (G−1)) + 1)`

Ces deux stabilities initiales ne doivent pas être confondues avec une migration d'une ancienne carte déjà révisée : le facteur 0,8 n'est pas une règle de conversion de tout état FSRS-6.

### 3.3 Courbe de rappel à double trace

Le calcul est réparti en deux composantes :

- `R_f(t)` dépend de `S_f`, `w23`, `w25` et `w33` ;
- `R_s(t)` dépend de `S_s`, `D`, `w24`, `w26` et `w32`.

Les poids non normalisés de mélange dépendent de la mémoire :

`a_f = w27 × S_f^(−w29)`  
`a_s = w28 × S_s^(w30) × exp((D−5) × (w31−0.5))`

La rétention globale est la moyenne pondérée des deux composantes avec un epsilon de `10⁻⁵` afin de borner la probabilité et d'obtenir `R(0)=0.99999`.

### 3.4 Mise à jour après réponse

Les quatre notes utilisées par FLASH sont `1=Again`, `2=Hard`, `3=Good`, `4=Easy`.

Pour chaque trace, une fonction de perte calcule une stabilité après oubli ; une fonction de succès calcule une augmentation, modulée par la note. Les offsets des paramètres sont distincts : `k=7` pour la trace lente et `k=15` pour la trace rapide.

La trace lente utilise la rétention globale mixée. La trace rapide utilise la composante rapide brute. Les deux utilisent la difficulté avant la réponse. Sur `Again`, la trace rapide est plafonnée à 80 % de la nouvelle trace lente avant bornage. La difficulté est ensuite mise à jour avec la rétention globale et une régression vers sa difficulté initiale facile à coefficient `0.01`.

Les trois nouveaux états sont arrondis à huit décimales et bornés. Le temps écoulé est fractionnaire : `(timestamp courant − lastReviewedAt) / 86 400 000`. Les répétitions rapprochées ne sont donc pas arrondies à un jour entier.

### 3.5 Calcul de l'intervalle

FSRS-7 ne reprend pas simplement l'inversion analytique de FSRS-6. V10 résout numériquement l'équation `R(I; S_s, S_f, D) = rétention cible`, dans l'espace logarithmique : jusqu'à sept itérations de Newton bornées, puis une bissection si l'erreur de rétention est supérieure à `0.001`. L'intervalle est fractionnaire et borné par le maximum configuré.

La cible doit être strictement comprise entre 0 et 1 ; elle est bornée à `[0.0001, 0.9999]` dans la résolution. Au plafond supérieur, l'intervalle retourné vaut zéro.

### 3.6 Ce que fait le scheduler autour du modèle

Le modèle fournit états mémoire, rétention et intervalle. Le scheduler FLASH gère séparément les étapes `New`, `Learning`, `Review` et `Relearning`, l'échéance, le fuzz, la suspension, l'enterrement, les cartes sœurs, les leeches et les campagnes DS. Les étapes courtes sont une politique de planification et non une formule de mémoire FSRS-7.

Les campagnes DS continuent à calculer une disponibilité prévisionnelle sans modifier directement le modèle mémoire réel. Le sélecteur DS choisit maintenant le bon modèle carte par carte pendant la coexistence FSRS-6/FSRS-7. Les révisions quotidiennes et les sessions ne sont pas plafonnées.

## 4. Migration V9 → V10

### 4.1 Règle de sécurité

FSRS-6 ne stocke pas `stabilityFast`. On ne peut pas retrouver cette trace à partir du seul couple `(S,D)`. V10 ne crée donc jamais automatiquement `stabilityFast = 0.8 × stability` pour une carte ancienne et déjà révisée.

### 4.2 Historique rejoué

La carte est éligible au rejeu si les journaux FSRS-6 disponibles satisfont les contrôles suivants : événements présents, notes de 1 à 4, dates numériques valides, nombre d'événements égal à `totalReviews`, horodatage final égal à `lastReviewedAt`, première date postérieure ou égale à `createdAt` si cette date existe. Le rejeu utilise les horodatages triés et les intervalles réels.

Ces contrôles sont des **heuristiques de complétude**, pas une preuve absolue : un journal peut avoir perdu un événement puis avoir des compteurs cohérents. Les cartes ainsi migrées sont marquées `replayed-complete-history-fsrs7`.

### 4.3 Historique incomplet

Une carte révisée qui ne satisfait pas ces critères reste en FSRS-6 avec son état et ses paramètres hérités. Elle porte `retained-fsrs6-incomplete-history`. Une carte réellement nouvelle et non révisée peut commencer en FSRS-7. Cette coexistence est volontaire : elle évite de fausser la mémoire en inventant des données.

Les dates dues existantes ne sont pas recalculées lors de la mise à niveau. Les journaux historiques sont en lecture seule pendant le rejeu. IndexedDB conserve sa base `flash-local-v5`, son schéma 5 et les objets média.

## 5. Optimiseur : limite volontaire de V10

V10 désactive l'ancien optimiseur FSRS-6 pour les cartes FSRS-7 : des poids à 21 dimensions ne peuvent pas entraîner un modèle à 34 dimensions.

L'optimiseur officiel documenté passe par `@open-spaced-repetition/binding`, convertit le CSV d'historique en items, entraîne des paramètres pour un `modelVersion` explicite, puis évalue les prédictions sur des découpages temporels. Le guide indique un binding WASI adapté au navigateur/Worker. Cette dépendance et son binaire WASM ne sont pas inclus dans V10 : l'environnement de construction ne disposait pas de la toolchain Rust/WASM et d'un registre de paquets joignable pour obtenir et tester le binaire.

V10 utilise donc les 34 poids génériques publiés pour FSRS-7. L'interface explique que l'optimisation personnalisée n'est pas active. C'est préférable à un optimiseur approximatif ou à la réutilisation incorrecte de l'optimiseur FSRS-6.

## 6. Interface, usage et stockage

- Architecture de navigation Accueil / Réviser / Bibliothèque conservée.
- Organisation Matière → Chapitre → Cartes conservée.
- Pile du moment sans quota quotidien ou de session.
- Bibliothèque, DS, révisions blanches, suspensions, enterrements, groupes de cartes sœurs et gestion des leeches conservés.
- Edition d'une carte : retour au chapitre d'origine.
- MathJax est embarqué localement et les délimiteurs TeX usuels sont normalisés.
- Styles Liquid Glass appliqués principalement à la navigation et aux contrôles ; les surfaces de cartes restent mates pour le confort de lecture.
- Animations de pression et transitions désactivées ou réduites selon `prefers-reduced-motion`.
- `navigator.vibrate` est appelé uniquement si disponible. Safari iOS peut ne pas exposer cette API ; aucune vibration n'est garantie.
- Service Worker versionné `flash-pwa-v10.0.0` ; fichiers FSRS-6 et FSRS-7 préchargés localement.

## 7. Validation effectuée

Commande exécutée depuis le dossier projet :

`node --test tests/*.test.cjs`

**40 tests réussis, 0 échec.** Couverture : vecteurs et équations FSRS-7, 34 poids, états manquants, temps fractionnaire, intervalle cible, override de rétention, fuzz, coexistence FSRS-6/FSRS-7, migration avec historiques complets/incomplets, programme DS multi-modèle, rendu mathématique, ressources hors ligne, files, suspension, enterrement, cartes sœurs, leeches, retour au chapitre et CSS mobile.

En outre, les fichiers JavaScript ont été contrôlés par `node --check`, les fichiers du Service Worker comparés aux fichiers présents et le ZIP réextrait puis testé.

**Non testé dans cet environnement :** comparaison différentielle au moteur officiel Rust/WASM (non compilé), exécution dans un vrai navigateur mobile, Safari iOS et interactions tactiles réelles. L'essai Chromium headless n'a pas démarré dans cet environnement. Les 40 tests sont des tests automatisés internes/regression, pas un certificat de parité complète.

## 8. Verdict technique

FLASH V10 possède désormais une implémentation JavaScript des équations FSRS-7 et une migration mixte prudente. Cela ne la rend pas identique au scheduler Anki : Anki main épingle toujours `fsrs 6.6.2` dans le `Cargo.toml` consulté, tandis que V10 adopte FSRS-7 pour la nouvelle mémoire. Le scheduler d'Anki et son optimiseur officiel ne sont pas embarqués.

La prochaine étape pour viser une parité exécutable est d'intégrer une version épinglée du binding WASI FSRS-7 et de comparer ses résultats à FLASH sur un corpus de traces déterministes : états initiaux, 4 notes, temps fractionnaires, intervalles, transitions d'apprentissage et données de rejeu. La parité du scheduler Anki, au-delà du modèle FSRS, demande encore un port et une suite différentielle dédiée.
