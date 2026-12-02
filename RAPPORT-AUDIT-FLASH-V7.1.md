## Addendum V7.1.1 — cause racine du moteur MathJax

Le paquet `vendor/mathjax/tex-chtml-full.js` correspond au composant MathJax 3 `input/tex-full` + output CHTML. La documentation officielle précise que `input/tex-full` inclut les extensions TeX sauf `physics` et `colorv2`. Or `index.html` déclarait `physics` dans `tex.packages` sans charger le composant `[tex]/physics`. Cette incohérence de configuration est une cause directe et reproductible du démarrage impossible. Le correctif V7.1.1 retire `physics` de la liste active. Les commandes TeX standards utilisées dans les cartes (grec, relations, fractions, exposants, environnements AMS) et les extensions du bundle complet restent disponibles. Les commandes spécifiques du package LaTeX `physics` (par exemple `\dv`, `\qty`, `\vb`) ne sont pas garanties dans cette configuration. Pour les intégrer ultérieurement, il faudra embarquer réellement le composant `[tex]/physics`, le charger explicitement, puis gérer le conflit documenté avec `braket`.

La documentation MathJax : https://docs.mathjax.org/en/v3.2/input/tex/extensions/physics.html et https://docs.mathjax.org/en/v3.2/components/input.html.

Le cache Service Worker et les URL versionnées passent à 7.1.1 afin d’éviter que le navigateur conserve l’ancienne configuration. Aucun contenu de carte ni donnée IndexedDB n’est modifié.

---

# Rapport technique — FLASH V7.1.0

**Date de l'audit :** 1 décembre 2026  
**Base :** paquet FLASH V7.0.0, modifié en V7.1.0  
**Objectifs :** corriger les formules générées par IA, intégrer le fuzz pseudo-aléatoire de type Anki, relier un optimiseur FSRS à l'application, conserver les données locales et documenter les écarts avec Anki.

---

## 1. Résumé exécutif

V7.0.0 avait déjà un moteur MathJax 3.2.1, mais le convertisseur `renderRichText()` reconnaissait principalement `\(...\)` et `\[...\]`. La capture reçue le 1 décembre 2026 présente une carte de physique dont la réponse contient `$a$`, `$a \sim \lambda$` et `$a \ll \lambda$`. Ces expressions n'étaient pas normalisées ; le processeur MathJax ne les recherchait donc pas.

V7.1 ajoute un analyseur de délimiteurs avec reconnaissance heuristique des paires dollars, sans activer globalement `$...$` dans MathJax. Les trois expressions exactes de la capture sont couvertes par les tests. Les prix de type `$2.50` restent en texte. Les expressions mathématiques numériques comme `$2$` sont également traitées.

L'ancien dossier contenait déjà un `fsrs-optimizer.js`, mais `index.html` ne le chargeait pas, l'interface n'avait aucun bouton relié, et le scheduler ne consommait pas de poids appris. V7.1 charge ce module, le lance dans un `Web Worker`, transmet les journaux FSRS admissibles, stocke les poids résultants et les utilise ensuite dans le scheduler, les estimations de rappel et la campagne DS. Le module est une adaptation JavaScript de la méthode FSRS-RS 6.6.2 : ce n'est pas le crate Rust compilé et l'identité numérique des poids n'est pas garantie.

Le fuzz utilise désormais les primitives de seed/ChaCha12 et conversion `f32` de la famille `rand` 0.10.x, alignées sur les références étudiées dans le code Anki et les dépendances résolues dans l’écosystème FSRS. FLASH n'a pas de `CardId` identique à Anki : les UUID FLASH sont convertis en identifiants de substitution 64 bits déterministes. Les mêmes primitives ne permettent donc pas d'obtenir les mêmes tirages carte pour carte qu'une collection Anki donnée.

**Résultat automatisé au dernier passage : 35 tests réussis, 0 échec.** Aucun navigateur iOS réel n'a été exécuté dans cet environnement ; aucun essai manuel tactile sur l'iPhone n'est revendiqué.

## 2. Dépôt et sources de référence

### 2.1 Anki et FSRS

- Dépôt Anki : https://github.com/ankitects/anki
- Sources du scheduler : https://github.com/ankitects/anki/tree/main/rslib/src/scheduler
- Sources FSRS-RS 6.6.2 : https://github.com/open-spaced-repetition/fsrs-rs/tree/v6.6.2
- Documentation du crate fsrs 6.6.2 : https://docs.rs/crate/fsrs/6.6.2
- Releases FSRS-RS : https://github.com/open-spaced-repetition/fsrs-rs/releases
- Manuel de paramètres Anki : https://docs.ankiweb.net/deck-options.html
- FAQ FSRS Anki : https://faqs.ankiweb.net/frequently-asked-questions-about-fsrs.html
- FSRS4Anki et explication de l'optimisation : https://github.com/open-spaced-repetition/fsrs4anki

La version `fsrs` 6.6.2 est publiée sur crates.io le 29 août 2026. La documentation Rust fournit l'API scheduler `FSRS::next_states` et l'optimisation `compute_parameters`, qui consomme des séries de `FSRSItem` / `FSRSReview`. La version de bibliothèque embarquée par Anki est à vérifier dans le `Cargo.toml`/lockfile du commit Anki correspondant à la release réellement installée ; ne pas déduire une identité du seul fait que les paramètres portent 21 nombres.

### 2.2 MathJax

- Documentation officielle TeX delimiters : https://docs.mathjax.org/en/v3.1/input/tex/delimiters.html
- Configuration TeX : https://docs.mathjax.org/en/v3.1/options/input/tex.html
- Guide contenu dynamique : https://docs.mathjax.org/en/v3.1/web/typeset.html

MathJax active par défaut `\(...\)`, `\[...\]` et `$$...$$`, mais pas les simples `$...$`. La raison documentée est l'ambiguïté avec les prix en dollars. V7.1 garde cette protection et normalise localement les anciens délimiteurs dollar.

### 2.3 RNG et binding navigateur

- `rand` 0.10.3 : https://docs.rs/rand/0.10.3/rand/rngs/struct.StdRng.html
- `rand_core` / SeedableRng : https://docs.rs/rand_core/0.10.1/rand_core/trait.SeedableRng.html
- FSRS pour navigateur : https://github.com/open-spaced-repetition/fsrs-browser
- Binding FSRS avec WASI : https://github.com/open-spaced-repetition/ts-fsrs/tree/main/packages/binding

Le projet `fsrs-browser` visible publie la version 6.6.0 et son `Cargo.toml` dépend de `fsrs = 6.6.0`, pas 6.6.2. Le binding plus récent documente une exécution WASI dans un Worker, mais recommande pour le navigateur les en-têtes `Cross-Origin-Opener-Policy: same-origin` et `Cross-Origin-Embedder-Policy: require-corp`. Cette contrainte doit être prise en compte sur un hébergement statique tel que GitHub Pages.

## 3. Défaut mathématique de la capture

### 3.1 Carte d'origine

La réponse contenait la suite de texte suivante :

```text
La diffraction est nettement observée lorsque la taille $a$ de l'ouverture ou de l'obstacle est de l'ordre de grandeur ou inférieure à la longueur d'onde ($a \sim \lambda$ ou $a \ll \lambda$).
```

Le contenu mathématique est raisonnable et les commandes `\sim` et `\ll` font partie de TeX. Le problème est que V7.0 n'extrayait pas ces formules, car les `$` n'étaient pas délimiteurs actifs.

### 3.2 Correctif V7.1

Fichier : `math-delimiters.js`  
Fonctions : `looksLikeMath()`, `tokenize()`, `render()`  
Intégration : `renderRichText()` dans `app.js`

La normalisation prend en charge :

| Entrée | Interprétation |
|---|---|
| `\(x^2\)` | formule en ligne |
| `\[x^2\]` | formule isolée |
| `$$x^2$$` | formule isolée |
| `$a$` | formule en ligne si variable isolée |
| `$a \sim \lambda$` | formule en ligne via commande TeX |
| `$a \ll \lambda$` | formule en ligne via commande TeX |
| `$2$` | formule numérique isolée |
| `$2.50 pour le premier, puis $2.00` | texte / prix, pas formule |
| `\$12` | dollar échappé, pas délimiteur |

Les simples dollars ne sont pas activés globalement dans MathJax. `math-delimiters.js` transforme d'abord les expressions reconnues en `\(...\)` ou `\[...\]`, puis `setMainHTML()` attend `MathJax.startup.promise` et `typesetPromise()`. Les erreurs du moteur provoquent maintenant un avertissement visible.

### 3.3 Limites du parseur

Le dollar simple est intrinsèquement ambigu. Une paire `$...$` contenant un texte non mathématique, qui ressemble néanmoins à une expression, peut encore être interprétée comme mathématique. La convention à donner aux futures générations IA reste donc `\(...\)` et `\[...\]`. Le parseur V7.1 sert surtout à rendre rétrocompatibles les cartes déjà produites.

Une commande TeX invalide, une macro privée inventée, un environnement incomplet ou une extension non chargée reste invalide ; il n'existe aucun convertisseur magique permettant de comprendre tout texte arbitraire.

## 4. Fuzz de type Anki

### 4.1 Caractéristiques du code V7.0

La V7.0 utilisait un hachage/déterminisme simplifié. Ce n'était pas le flux `StdRng` observé dans les sources Anki étudiées. Les bornes d'intervalle et la dispersion générale pouvaient sembler correctes, mais le générateur et les graines différaient.

### 4.2 V7.1

Fichier : `anki-rng.js`  
API principale : `seedFromU64`, `chacha12Block`, `uniformF32FromSeed`, `seedForCard`, `cardFuzzFactor`

La réimplémentation couvre :

1. Expansion de graine de 64 bits selon le chemin `SeedableRng::seed_from_u64` de `rand_core` 0.10.x.
2. Bloc ChaCha12 correspondant à la famille `StdRng` du crate `rand` 0.10.x.
3. Conversion de la valeur aléatoire en `f32` avec la mantisse utile.
4. Graine basée sur l'identifiant numérique de carte plus le compteur de répétitions ; le chemin de reprogrammation utilise le décalage d'une répétition.
5. Variation des intervalles selon les bandes de fuzz FSRS/Anki et contraintes d'intervalle précédent.

Le flux aléatoire est pseudo-aléatoire mais déterministe : une carte et un compteur de révisions identiques conduisent au même tirage, ce qui facilite les sauvegardes et tests.

### 4.3 Pourquoi les résultats ne sont pas identiques à Anki

Anki possède un `CardId` numérique exact. FLASH a des UUID locaux. V7.1 calcule donc un `fsrsCardId` 64 bits de substitution depuis l'UUID et le persiste dans la carte. Cela permet stabilité entre redémarrages et appareils après sauvegarde, mais la graine n'est pas le `CardId` d'une collection Anki.

Autre écart : le replanificateur Anki peut utiliser son équilibrage de charge et le contexte d'une collection, que FLASH n'a pas. Les mêmes bornes et générateur ne garantissent pas les mêmes échéances quand les identifiants et le contexte diffèrent.

## 5. Optimiseur FSRS personnel

### 5.1 État dans V7.0

Le fichier `fsrs-optimizer.js` existait dans le dossier, mais n'était pas chargé depuis `index.html`, aucun bouton n'exécutait son calcul et `schedulerSettings.weights` n'était pas lié aux résultats optimisés. L'optimiseur n'était donc pas disponible à l'utilisateur malgré la présence du fichier.

### 5.2 Intégration V7.1

Fichiers :

- `fsrs-optimizer.js` : préparation des historiques et adaptation JS de l'optimiseur.
- `optimizer-worker.js` : Worker autonome.
- `index.html` : chargement local des modules.
- `app.js` : UI, lecture des logs, lancement du Worker et persistance.

Le traitement utilise uniquement les logs de révision espacée `k:'s'` avec notes 1–4. Les logs de révision blanche (`k:'w'`) sont exclus. Les historiques sont groupés par carte, triés chronologiquement, les révisions du même jour restent dans la séquence mémoire courte mais ne sont pas prises comme cible de supervision longue. Un champ « ignorer avant le » permet de filtrer les anciennes observations.

La méthode adaptée inclut :

- extraction des préfixes d'historique par carte ;
- initialisation des quatre stabilités de départ à partir des observations de première révision ;
- filtrage des groupes d'intervalles extrêmes ;
- probabilité de rappel par courbe FSRS-6 ;
- perte binaire croisée pondérée ;
- propagation des gradients à travers la récurrence de mémoire ;
- Adam, régularisation L2 et bornes de paramètres ;
- conservation des poids génériques si l'échantillon ou la perte ne permet pas une personnalisation sûre.

Le nombre d'étapes de réapprentissage sélectionné est maintenant transmis au Worker et utilisé dans les limites dynamiques de paramètres court-terme.

### 5.3 Règles de prudence

- Les observations doivent être de vraies réponses honnêtes. FSRS traite Again comme un échec et Hard/Good/Easy comme des réussites.
- L'historique des révisions blanches ne sert pas à entraîner le modèle, car il ne représente pas une échéance espacée normale.
- L'optimiseur ne modifie pas les échéances de toutes les cartes à la volée. Il change les poids employés lors des prochaines réponses ; c'est cohérent avec le comportement prudent d'Anki par défaut, qui n'impose pas de rescheduler les cartes existantes.
- L'optimisation est manuelle ; Anki indique qu'une optimisation mensuelle suffit généralement.
- En cas d'échec, les poids précédents sont conservés. Une option permet de revenir aux poids génériques.

### 5.4 Limite critique

`fsrs-optimizer.js` est un port JavaScript indépendant de la méthode FSRS-RS 6.6.2, pas le crate Rust. Les opérations flottantes, le seed de shuffle, les performances et des détails du prétraitement peuvent différer. Les tests avec un dataset synthétique prouvent que le Worker produit des poids finis et réduit sa propre loss d'entraînement ; ils ne prouvent pas que les mêmes 21 nombres qu'Anki seront obtenus avec le même revlog.

Une copie strictement équivalente demanderait de construire et d'embarquer le crate Rust `fsrs-rs` 6.6.2 en WASM, ou d'utiliser le binding officiel compatible avec l'hébergement. La bibliothèque `fsrs-browser` disponible dans la source vérifiée est en 6.6.0. Le binding WASI récent documente les headers COOP/COEP pour le browser ; GitHub Pages ne permet pas de définir ces headers par un simple fichier de dépôt. Pour un hébergement GitHub Pages autonome et hors ligne, l'adaptation JS locale évite cette dépendance, au prix de l'écart de parité documenté.

## 6. Paramètres et fonctions Anki comparés

| Fonction Anki | V7.1 | Remarque |
|---|---|---|
| FSRS-6 21 paramètres | Oui | mêmes valeurs génériques de référence 6.6.2, moteur JS |
| Stabilité/difficulté | Oui | modèle mémoire porté |
| Desired retention | Oui | valeur globale configurable 70–97 % |
| Optimize | Oui, adaptation locale | pas le binaire Rust officiel |
| Review history | Oui | logs locaux FSRS `k:'s'` |
| Ignore old reviews | Oui | date limite selectable |
| Learn/Relearn steps | Oui | configurable, mêmes catégories, états et queue propres |
| Max interval | Oui | configurable |
| Day rollover | Oui | heure configurable, défaut 4h |
| Fuzz | Oui | seed/ChaCha12 et tranches alignés, ID de substitution |
| Reschedule on change | Non par défaut | garde les échéances comme l'Anki par défaut |
| Deck presets multiples | Non | réglages globaux FLASH |
| Load balancer de collection | Non | pas de base revlog Anki/collection complète |
| Health check complet / RMSE bins | Non | log-loss entraînement avant/après affichée si disponible |
| Leech handling, burying, filtered decks, FSRS helper | Non | hors périmètre de la PWA de FLASH |

## 7. Données locales et mise à jour

Base : `flash-local-v5`, IndexedDB version 5. V7.1 ne change pas le numéro de schéma et ne supprime aucun store. Il ajoute au besoin `fsrsCardId`, clé pseudo-aléatoire persistée. Les poids sont stockés sous `settings.schedulerConfig`; sauvegarde JSON inclut les cartes, médias, logs, DS et paramètres.

L'installation doit conserver la même URL et les données de Safari. Exporter une sauvegarde avant publication. Ne pas supprimer les données du site pour renouveler le Service Worker.

## 8. Vérifications exécutées

Commandes :

```bash
node --check app.js
node --check fsrs6.js
node --check exam-campaign.js
node --check fsrs-optimizer.js
node --check optimizer-worker.js
node --test tests/*.test.cjs
```

Résultat : **35/35 tests Node réussis**.

Couverture principale :

- vecteurs mathématiques FSRS-6 référencés dans `tests/fsrs6.test.cjs` ;
- sortie ChaCha12 et graine `CardId + reps` ;
- fuzz stable pour même carte/compteur et différent après nouvelle réponse ;
- conversion des trois formules de la capture ;
- conservation des prix et dollars échappés ;
- MathJax local et fontes ;
- optimisation synthétique, longueur 21, valeurs finies, log-loss réduite, données insuffisantes sans invention de poids ;
- paramètre du nombre d'étapes de réapprentissage ;
- campagnes DS et disponibilité des cartes ;
- ajout dynamique et attente de MathJax ;
- Service Worker et ressources pré-cachées ;
- upgrade IndexedDB non destructif et catalogue de symboles absent.

Non vérifié :

- application lancée en Safari réel sur iPhone 13 Pro ;
- rendu tactile et comportement en mode avion sur appareil ;
- résultat exact de l'optimiseur contre le binaire `fsrs-rs 6.6.2` sur un revlog réel ;
- comparaison exhaustive de toutes les transitions / intervalles / load balancing contre Anki Desktop ;
- restauration d'une sauvegarde personnelle réelle.

## 9. Conclusion d'ingénierie

V7.1 corrige le défaut précis de la carte de diffraction et rend l'optimiseur effectivement accessible et relié au scheduler. Le tirage du fuzz utilise maintenant les primitives déterministes étudiées chez Anki. Mais ce projet ne doit pas être décrit comme « exactement Anki » : son scheduler, son identifiant pseudo-aléatoire et son optimiseur sont des adaptations JavaScript, et des fonctionnalités de collection Anki restent absentes. Une parité vérifiable demanderait une campagne de tests différentiels contre le binaire Rust 6.6.2 et idéalement une intégration WASM officielle adaptée aux contraintes HTTP de l'hébergement.

Cette version est donc un correctif substantiel et une version candidate à tester sur l'iPhone, pas une certification d'absence de défaut.
