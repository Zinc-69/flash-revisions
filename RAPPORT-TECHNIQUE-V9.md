# FLASH V9.0.0 — rapport technique et audit de compatibilité Anki

Date de build : 2 décembre 2026  
Base analysée : archive FLASH V8.0.0 fournie dans cette conversation  
Cible mémoire : FSRS-6, avec les paramètres de référence `fsrs` 6.6.2 utilisés par le dépôt Anki vérifié.

## 1. Résumé exécutif

V9 est une évolution importante de l'application locale FLASH :

- machine d'états de file séparant cartes actives, suspendues, enterrées automatiquement et enterrées manuellement ;
- enterrement de cartes sœurs sur groupe explicite ;
- seuil et action de leech ;
- règles d'étapes d'apprentissage et de réapprentissage améliorées ;
- retour à la page du chapitre après modification ou annulation d'une carte ;
- ergonomie mobile pour les sélecteurs de DS et les réglages ;
- couche visuelle Liquid Glass réservée aux contrôles et à la navigation, avec contenu pédagogique mat et lisible ;
- conservation de la base IndexedDB et des fichiers médias locaux.

**État de conformité :** V9 reste un scheduler JavaScript indépendant, inspiré et testé contre des comportements observables d'Anki. Elle n'embarque pas le scheduler complet `rslib` d'Anki compilé en WebAssembly. La parité totale de l'application avec Anki n'est donc pas certifiée et ne doit pas être annoncée comme telle.

## 2. Source de référence et version du modèle

Le `Cargo.toml` du dépôt Anki vérifié épingle le crate `fsrs` en version 6.6.2. La version V9 conserve FSRS-6 et ses 21 poids. Le dépôt `fsrs-rs` fournit la bibliothèque Rust, le calcul des prochains états et l'optimiseur. Références :

- Anki Cargo : <https://github.com/ankitects/anki/blob/main/Cargo.toml>
- FSRS-RS : <https://github.com/open-spaced-repetition/fsrs-rs>
- FSRS-RS release v6.6.2 : <https://github.com/open-spaced-repetition/fsrs-rs/releases/tag/v6.6.2>
- FAQ Anki sur FSRS : <https://github.com/ankitects/anki/blob/main/docs-site/faqs/what-spaced-repetition-algorithm.mdx>

Les équations FSRS et les poids génériques ne constituent qu'une partie du scheduler. Le scheduler Anki comprend aussi une machine d'états, des files, des étapes, les contraintes d'intervalle, le fuzz, le journal, les presets et plusieurs règles périphériques.

## 3. Machine d'états et files de cartes

V9 sépare les statuts de file :

| Statut FLASH | Sémantique | Réversible |
|---|---|---|
| `active` | carte admissible dans les files de révision | — |
| `suspended` | désactivée jusqu'à réactivation | oui |
| `schedBuried` | enterrée automatiquement jusqu'au prochain jour de révision | expiration automatique / déterrer |
| `userBuried` | enterrée manuellement jusqu'au prochain jour de révision | expiration automatique / déterrer |

Le modèle correspond aux distinctions de `CardQueue` dans Anki (`New`, `Learn`, `Review`, `DayLearn`, `PreviewRepeat`, `Suspended`, `SchedBuried`, `UserBuried`) sans prétendre reproduire toutes les files et tous les parcours de l'application Anki.

Source : <https://github.com/ankitects/anki/blob/main/rslib/src/card/mod.rs>

### 3.1 Enterrement de cartes sœurs

Anki relie les cartes issues d'une même note à l'aide de `note_id`. FLASH n'a pas encore d'objet Note équivalent : chaque flashcard est autonome. V9 ajoute donc `siblingGroupId` (et le champ facultatif `GROUP:` dans l'import en chaîne). Seules les cartes portant exactement le même identifiant de groupe sont candidates à l'enterrement automatique. Un chapitre entier n'est jamais considéré comme un groupe de cartes sœurs par défaut.

Options prises en charge :
- enterrer les nouvelles cartes sœurs ;
- enterrer les cartes de révision sœurs ;
- enterrer les apprentissages interjournaliers sœurs.

Les cartes en étape d'apprentissage intrajournalière ne sont pas enterrées. L'ordre des types de cartes est pris en compte pour éviter d'enterrer rétroactivement une carte de priorité supérieure déjà passée.

Sources :
- <https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/learning.rs>
- <https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/relearning.rs>
- <https://github.com/ankitects/anki/blob/main/proto/anki/deck_config.proto>

### 3.2 Suspension et enterrement ne changent pas la mémoire

Suspension et enterrement ne réécrivent ni la stabilité, ni la difficulté, ni la date d'échéance FSRS. Suspendre une carte enterrée la retire de l'état enterré. Réactiver une carte suspendue ne la réinitialise pas : elle retrouve son état planifié. Enterrer une carte ne la supprime pas de la bibliothèque.

### 3.3 Cartes leeches

V9 ajoute un seuil configurable (0 désactive le comportement) et deux actions :
- étiqueter uniquement ;
- étiqueter et suspendre.

La détection suit la règle Anki : au seuil puis tous les `ceil(seuil / 2)` oublis supplémentaires. La suspension automatique ne doit pas réinsérer la carte dans la session courante. L'état de réapprentissage et l'historique restent enregistrés pour permettre une réactivation ultérieure.

Source : <https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/review.rs>

## 4. Fuzz

V9 implémente une génération pseudo-aléatoire déterministe basée sur les primitives `StdRng` / ChaCha12 étudiées dans le code de référence et la règle de graine de carte : `CardId.rotate_left(8).wrapping_add(reps)`. La valeur est stable pour un même identifiant numérique et un même nombre de répétitions.

Source de la graine : <https://github.com/ankitects/anki/blob/main/rslib/src/card/mod.rs>

**Différence résiduelle incontournable :** les cartes FLASH sont identifiées par des UUID textuels, alors qu'Anki dispose d'un `CardId` numérique. FLASH calcule donc un identifiant numérique stable de substitution (`fsrsCardId`). Les tirages sont déterministes dans FLASH mais ne peuvent pas être identiques à ceux d'une collection Anki indépendante pour une carte dont l'ID original n'a pas été importé. Une reproduction de la séquence nécessite aussi de figer exactement les versions de `rand`, `rand_chacha`, `rand_core` et la conversion de flottant utilisée par le binaire ciblé.

## 5. FSRS et scheduler — ce qui est aligné et ce qui ne l'est pas

### Aligné / testé
- FSRS-6 et les 21 poids de référence ;
- précision flottante réduite aux points de calcul principaux pour se rapprocher des opérations `f32` du crate ;
- vecteurs numériques de référence FSRS-RS ;
- réponses Again / Hard / Good / Easy ;
- états New / Learning / Review / Relearning ;
- configuration des étapes courtes d'apprentissage et de réapprentissage ;
- contraintes d'intervalle, fuzz et date de bascule journalière ;
- journal de révision local et entraînement de paramètres propre à FLASH.

### Non identique / non certifié
- le code d'exécution est un port JavaScript, pas le crate Rust officiel `fsrs` ;
- le scheduler complet `rslib` d'Anki n'est pas compilé et exécuté dans FLASH ;
- le modèle `Note → Card` et les modèles de note Anki ne sont pas reproduits ; `siblingGroupId` est un pont explicite et non une note Anki ;
- les ID de cartes originaux d'Anki ne sont pas présents, donc fuzz non bit-à-bit pour les cartes FLASH ;
- tous les presets, toutes les files spécialisées, l'équilibrage de charge, les cartes d'aperçu, les réordonnancements et l'import/export natif de collection ne sont pas réimplémentés ;
- l'optimiseur JavaScript n'est pas le `compute_parameters` Rust officiel ; ses poids peuvent différer ;
- il n'existe pas de test différentiel exécutant un même corpus de cartes dans deux binaires (Anki officiel et FLASH) et comparant toutes les transitions.

La cible de compatibilité totale nécessiterait de compiler/embarquer une version précisément épinglée du scheduler Rust officiel ou un adaptateur WASM équivalent, puis de faire passer à FLASH le même corpus de tests que le binaire officiel. Il faudrait aussi décider des obligations AGPL du code Anki si des fichiers `rslib` sont copiés ou adaptés.

## 6. Optimiseur FSRS

L'optimiseur personnel local demeure le port JavaScript déjà présent dans V8, dans un Worker. Il utilise les journaux espacés (`k='s'`) et ignore les révisions blanches. Il applique les bornes, la régularisation et les critères de quantité d'historique de son implémentation.

Il ne doit pas être décrit comme le même binaire ni comme des résultats identiques à `fsrs-rs::compute_parameters`. Une comparaison de parité complète exige d'alimenter les deux optimiseurs avec un historique identique, la même date de coupure, la même configuration d'étapes et les mêmes règles de filtrage, puis de comparer pertes et paramètres.

Source officielle : <https://github.com/open-spaced-repetition/fsrs-rs>

## 7. Modifications UX / CSS

### Liquid Glass

La matière translucide est réservée à la barre de navigation et aux contrôles qui flottent au-dessus du contenu. Les cartes de révision, formulaires et blocs pédagogiques conservent une surface mate et contrastée, pour maintenir la lisibilité et éviter de placer un effet vitreux sous le texte de cours.

Référence Apple HIG : <https://developer.apple.com/design/human-interface-guidelines/materials>

### Programmation des DS

Le sélecteur de matière et le texte descriptif sont séparés par un espace vertical supplémentaire ; les chapitres imbriqués ont une zone de respiration et une ligne par chapitre sur les écrans étroits.

### Réglages sur téléphone

Sous 620 px, les grilles de formulaires passent en une seule colonne. Les champs sont limités à 100 % de largeur et utilisent `min-width: 0` pour éviter le débordement horizontal.

### Édition de cartes

`editReturnDeckId` mémorise le chapitre d'origine. Enregistrer ou annuler une modification ramène à la vue de ce chapitre, plutôt qu'à la racine de la bibliothèque.

## 8. Données locales et migration

- base : `flash-local-v5` ;
- version IndexedDB : 5, sans migration destructive ;
- cartes, journaux et Blob médias conservés ;
- nouveaux champs ajoutés à la carte : `queueState`, `buriedUntil`, `buriedByCardId`, `siblingGroupId`, `fsrsCardId`, `leeched` ;
- nouveaux réglages : enterrement de sœurs, seuil de leech, action de leech.

Effectuer une sauvegarde JSON avant remplacement de fichiers. Ne pas supprimer les données du site dans Safari. La validation de restauration sur un téléphone réel reste à effectuer.

## 9. Tests effectués

Commande : `node --test tests/*.test.cjs`

Résultat sur le build préparé : **46 tests réussis, 0 échec**.

Familles couvertes :
- vecteurs FSRS-6.6.2 ;
- transitions et étapes d'apprentissage ;
- fuzzy RNG, ChaCha12 et formule de graine ;
- campagnes DS ;
- MathJax, délimiteurs TeX IA et ressources hors ligne ;
- optimiseur et Worker ;
- suspension, enterrement, expiration et enterrement des cartes sœurs ;
- seuil des leeches ;
- retour à la vue du chapitre après édition ;
- contraintes CSS mobiles et espacements DS ;
- intégrité de manifeste et du précache du Service Worker.

Vérifications supplémentaires : contrôles syntaxiques Node sur les modules JavaScript et intégrité de l'archive ZIP.

**Non effectués :** build Rust/WASM du scheduler Anki (outils Rust absents de l'environnement), tests différentiels exhaustifs contre le binaire Anki, test réel sur Safari iOS et parcours tactile complet. Chromium headless n'a pas été exploitable dans cet environnement. Ces limites empêchent de déclarer le produit « exactement identique » ou « sans défaut ».

## 10. Références et licences

- Anki scheduler / code source : <https://github.com/ankitects/anki>
- Anki licence AGPL-3.0-or-later : <https://github.com/ankitects/anki/blob/main/LICENSE>
- FSRS-RS licence BSD-3-Clause : <https://github.com/open-spaced-repetition/fsrs-rs/blob/main/LICENSE>
- MathJax : <https://github.com/mathjax/MathJax/blob/master/LICENSE>
- Apple Human Interface Guidelines — Materials : <https://developer.apple.com/design/human-interface-guidelines/materials>

Aucun fichier source `rslib` Anki n'est copié dans FLASH V9. Le code de V9 est une implémentation indépendante de comportements observés et documentés. Si une version ultérieure incorpore du code AGPL d'Anki, il faudra traiter explicitement les obligations de cette licence avant distribution.
