# FLASH V7 — rapport technique, pédagogique et cahier de validation

**Version examinée :** FLASH 7.0.0  
**Date :** 1 décembre 2026  
**Base de départ :** FLASH 6.3.0 fournie dans la bibliothèque de cette conversation  
**Référence FSRS :** `open-spaced-repetition/fsrs-rs` tag `v6.6.2`  
**Référence scheduler :** sources publiques actuelles d'Anki (`ankitects/anki`) consultées le 1 décembre 2026

---

## 0. Conclusion exécutive

FLASH V7 corrige les faiblesses fonctionnelles identifiées dans V6.3 et met en place une base plus cohérente : port JavaScript des équations FSRS-6.6.2, transitions de révision explicites, historique local, prévision de campagne DS, moteur MathJax hors ligne et prompt IA spécialisé TeX.

Les tests automatisés du dossier `tests/` passent : **17 tests, 17 réussis, 0 échec**. Ils couvrent des vecteurs numériques FSRS publiés, des bornes de fuzz, des transitions de cartes, des cartes rendues disponibles par un DS, la projection de campagne et l'appel dynamique MathJax.

Il serait néanmoins faux de présenter cette version comme « exactement Anki » ou « parfaite sans correction » :

1. `fsrs6.js` est un port JavaScript indépendant, pas le crate Rust officiel embarqué dans Anki.
2. Les fonctions transcendantes de `Math` en JavaScript peuvent produire de très faibles écarts numériques par rapport au binaire Rust.
3. Le générateur de fuzz JavaScript est stable pour une carte/répétition, mais n'utilise pas le `StdRng` de Rust employé par Anki.
4. L'optimiseur FSRS d'Anki, le load balancer et plusieurs options de configuration avancées ne sont pas inclus.
5. Aucune comparaison différentielle complète n'a été exécutée face au binaire Rust d'Anki, et les tests tactiles Safari/iPhone n'ont pas été réalisés dans cet environnement.

La qualification correcte est donc : **FLASH V7 possède un modèle FSRS-6 fondé sur la référence 6.6.2 et un scheduler JavaScript qui reprend les principales règles Anki documentées, avec une couche de préparation DS et d'import IA ; il ne possède pas une parité intégrale certifiée avec Anki.**

---

## 1. Audit de V6.3 : problèmes identifiés

### 1.1 Rendu mathématique

La version 6.3 embarquait MathJax mais le cycle d'affichage ne vérifiait pas que le moteur TeX avait terminé son initialisation. L'objet global `MathJax` peut exister avant que `typesetPromise` soit disponible. La présence d'un objet de configuration ne signifie donc pas que la composition des formules est opérationnelle.

L'ancien rendu pouvait également masquer silencieusement les échecs. Le texte brut restait visible, donnant l'impression que le symbole `\theta`, `\lambda`, une fraction ou une matrice n'était pas pris en charge alors que la vraie défaillance se situait dans le chargement ou le cycle de composition.

**Correction V7 :**
- le contenu est injecté dans la vue, puis la fonction attend `MathJax.startup.promise` ;
- elle vérifie réellement la présence de `typesetPromise` ;
- les compositions sont séquencées pour éviter que deux changements d'écran se chevauchent ;
- le contenu mathématique précédent est nettoyé ;
- si MathJax échoue, un avertissement visible apparaît et le texte TeX d'origine reste conservé ;
- le moteur, ses fontes et ses ressources sont servis localement.

Documentation MathJax sur le contenu dynamique et `typesetPromise()` :  
https://docs.mathjax.org/en/v3.2/advanced/typeset.html

### 1.2 Convention de notation trop dépendante des symboles connus

Un clavier de symboles ou une liste de caractères ne peut jamais anticiper toutes les notations de mathématiques et de physique. Ajouter `θ`, `λ`, `∑`, `∫` ou une matrice à la main ne résout pas la cause du problème.

**Correction V7 :** pas de catalogue de symboles. Le texte conserve le TeX et MathJax le compose. L'IA doit produire des commandes TeX standard et compléter chaque formule par ses délimiteurs.

### 1.3 FSRS : équations correctes en partie, intégration non identique à Anki

V6.3 reprenait les 21 poids FSRS-6 et une grande partie des fonctions du modèle, mais il restait un port artisanal du calcul et du scheduler. Un point concret était la moyenne de retour de la difficulté : l'ancienne version employait une difficulté initiale Easy déjà bornée, alors que le modèle de référence calcule la valeur initiale non bornée avant d'appliquer la moyenne de retour. Ce détail change les transitions de difficulté.

**Correction V7 :** calcul séparé de `rawInitialDifficulty(4)` pour la moyenne de retour, et non de la valeur déjà bornée `initialDifficulty(4)`. Le test compare les résultats à la valeur de référence du code Rust.

### 1.4 Programme DS incomplet

V6.3 utilisait une règle ponctuelle qui avançait certaines cartes fragiles à l'approche du DS. Cela ne représentait pas un programme quotidien détaillé et pouvait donner une impression de faible influence de la date d'examen.

**Correction V7 :** la campagne est recalculée depuis l'état courant de toutes les cartes dans le périmètre choisi. Elle projette les étapes courtes des cartes nouvelles/en apprentissage, puis les prochaines répétitions FSRS jusqu'à la veille du DS.

---

## 2. Modèle mathématique FSRS-6

### 2.1 Source de référence

Le tag de référence consulté est :  
https://github.com/open-spaced-repetition/fsrs-rs/tree/v6.6.2

Le fichier de modèle contient les 21 paramètres, la courbe de rappel, le calcul d'intervalle, les difficultés initiales, la moyenne de retour et les fonctions de stabilité :  
https://github.com/open-spaced-repetition/fsrs-rs/blob/v6.6.2/src/model.rs

Le modèle stocke essentiellement deux quantités :

- **Stabilité (S)** : échelle de temps caractérisant la décroissance de la probabilité de rappel.
- **Difficulté (D)** : paramètre de difficulté de la carte, borné dans le modèle entre 1 et 10.

La rétention estimée dépend de la stabilité et du temps écoulé depuis la dernière révision. Pour une stabilité donnée, la probabilité de rappel décroît avec le temps. L'intervalle cible est obtenu en inversant cette courbe pour la rétention souhaitée.

### 2.2 Les 21 poids de référence

V7 embarque les valeurs FSRS-6 de référence :

```js
[
  0.212, 1.2931, 2.3065, 8.2956, 6.4133,
  0.8334, 3.0194, 0.001, 1.8722, 0.1666,
  0.796, 1.4835, 0.0614, 0.2629, 1.6483,
  0.6014, 1.8729, 0.5425, 0.0912, 0.0658,
  0.1542
]
```

Ces poids sont des valeurs génériques de référence. Ils ne constituent pas une optimisation personnalisée de l'historique de l'utilisateur.

### 2.3 Fonctions du modèle dans `fsrs6.js`

| Fonction | Rôle | Test V7 |
|---|---|---|
| `retrievability(S, t)` | Probabilité estimée de rappel | Vecteurs publiés et courbe à 90 % |
| `nextInterval(S, R)` | Intervalle pour une rétention souhaitée | Inversion de courbe |
| `initialStability(grade)` | Stabilité lors de la première acquisition | Quatre notes |
| `rawInitialDifficulty(grade)` | Difficulté initiale non bornée | Test de moyenne de retour |
| `initialDifficulty(grade)` | Difficulté initiale bornée | Quatre notes |
| `stabilityAfterSuccess(...)` | Croissance de stabilité après réussite | Vecteurs publiés |
| `stabilityAfterFailure(...)` | Mise à jour après oubli | Vecteurs et borne |
| `stabilityShortTerm(...)` | Mise à jour en cas de révision le même jour | Vecteurs publiés |
| `step(...)` | Transition complète du modèle | Difficulté/stabilité |
| `nextStates(...)` | États prévisionnels Again/Hard/Good/Easy | Scheduler |

Le port utilise `Math.fround` aux frontières des opérations principales afin de s'approcher du calcul scalaire `f32` de Rust. Cela ne suffit pas à garantir une identité numérique bit à bit : l'implémentation des fonctions `exp`, `log` et `pow` varie selon les runtimes.

### 2.4 Vecteurs de référence

Les tests `tests/fsrs6.test.cjs` comparent les calculs aux cas publiés dans le fichier de test/modèle FSRS-RS 6.6.2, notamment :

- valeurs de rétention estimée pour plusieurs couples temps/stabilité ;
- difficulté après Again, Hard, Good et Easy ;
- stabilité après réussite ;
- stabilité après oubli ;
- stabilité pour les transitions à court terme ;
- bornes et valeurs de fuzz de référence.

Ces contrôles sont plus pertinents qu'un test qui vérifie seulement que la sortie est un nombre, mais ils ne prouvent pas que chaque transition de scheduler est identique à Anki.

Référence de code :  
https://github.com/open-spaced-repetition/fsrs-rs/blob/v6.6.2/src/model.rs

---

## 3. Comparaison scheduler FLASH / Anki

### 3.1 La distinction fondamentale

FSRS est le **modèle de mémoire**. Anki est un **scheduler applicatif** qui entoure ce modèle : état de la carte, étapes, échéances, réponses, fuzz, délais d'apprentissage et options de deck. Deux applications peuvent utiliser les mêmes équations FSRS et obtenir des échéances différentes si leur scheduler diverge.

La source Anki utilisée dans cette analyse est le dépôt public :  
https://github.com/ankitects/anki

Les fichiers les plus pertinents sont :

- Revue : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/review.rs
- Apprentissage : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/learning.rs
- Réapprentissage : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/relearning.rs
- Fuzz : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/fuzz.rs
- Étapes : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/steps.rs
- Contexte des réponses : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/answering/mod.rs

### 3.2 Transition d'états dans FLASH V7

| État courant | Réponse | Comportement V7 |
|---|---|---|
| New | Again | Learning, première étape courte (1 min) |
| New / Learning | Hard | reste en apprentissage, délai intermédiaire (5 min 30 sur le premier couple d'étapes) |
| New / Learning | Good | avance à l'étape suivante (10 min), puis sort en Review |
| New / Learning | Easy | sort directement en Review |
| Review | Again | enregistre la mémoire FSRS Again, augmente les oublis, passe en Relearning (10 min) |
| Review | Hard / Good / Easy | calcule les états FSRS correspondants, applique fuzz et programme le prochain jour de review |
| Relearning | Again | recommence l'étape de réapprentissage |
| Relearning | Hard | conserve le réapprentissage avec le délai prévu |
| Relearning | Good / Easy | sort du réapprentissage et revient en Review |

Les étapes par défaut V7 sont : apprentissage `[60, 600]` secondes, réapprentissage `[600]` secondes, avec un début de journée de révision à 04:00. Le fuseau horaire est celui du navigateur. Les cartes peuvent être répétées autant que nécessaire : aucune limite quotidienne ou de session n'est imposée.

### 3.3 Intervalles et fuzz

Pour les réponses de review, V7 calcule les états Hard, Good et Easy depuis le même état mémoire courant, détermine les intervalles correspondant à la rétention cible, applique les contraintes de progression et les bornes du fuzz. L'intervalle Easy est rendu strictement supérieur à Good. Les règles de fuzz reprennent les paliers d'Anki, y compris l'absence de fuzz sous 2,5 jours et les bornes de variation progressives.

Une différence importante subsiste : Anki tire son facteur déterministe à partir d'une graine calculée avec l'ID de carte et le nombre de répétitions, en utilisant le générateur Rust `StdRng`. FLASH calcule un facteur stable via un hachage JavaScript de l'ID et du compteur de répétitions. La logique des bornes est testée, mais la valeur exacte par carte peut être différente.

Cela signifie que deux intervalles attendus de 12 jours peuvent être fuzzés à 11 jours dans une application et à 13 dans l'autre, sans divergence dans la courbe FSRS elle-même.

### 3.4 Écarts non implémentés

| Fonctionnalité Anki | État V7 | Conséquence |
|---|---|---|
| Modèle FSRS-6, 21 poids de référence | Implémenté en JS | Calculs très proches, pas de garantie bit à bit |
| États New / Learning / Review / Relearning | Principales transitions implémentées | Couverture de scheduler ciblée, options avancées absentes |
| Fuzz et bornes | Bornes alignées, seed différent | Quelques dates peuvent différer |
| Optimiseur FSRS personnel | Non implémenté | V7 ne calibre pas les poids sur ton historique |
| FSRS avec poids propres à chaque deck | Non implémenté | Poids globaux de référence |
| Load balancer / répartition des échéances | Non implémenté | Pas de redistribution optimisée du travail sur plusieurs jours |
| Leech / suspension et toutes options avancées | Non paritaire | Les comportements correspondants d'Anki ne sont pas reproduits |
| Toutes les variantes de scheduler d'Anki | Non paritaires | Ne pas importer des attentes exactes d'Anki pour ces réglages |

**Amélioration future si l'exactitude Anki devient prioritaire :** intégrer le crate FSRS officiel compilé pour WebAssembly, ou une couche Rust/WASM dédiée exposant les fonctions exactes utilisées par la version d'Anki retenue. Il faudra également utiliser la même structure d'état, les mêmes conversions de dates et le même générateur de fuzz. Le port actuel est plus simple à maintenir, mais n'est pas le meilleur choix pour revendiquer une identité complète.

---

## 4. Le programme de préparation aux DS

### 4.1 Périmètre

Un DS peut porter sur plusieurs matières. Chaque matière peut inclure tous ses chapitres ou un sous-ensemble. Une sélection explicite vide ne doit jamais être interprétée silencieusement comme « toutes les matières ».

La campagne prend les cartes sélectionnées et calcule une projection avec :

- l'état actuel de la carte ;
- la stabilité et la difficulté FSRS courantes ;
- le dernier jour de révision Anki ;
- la date de DS ;
- une rétention cible DS distincte (95 % par défaut, réglable) ;
- les étapes New/Learning/Relearning restantes.

### 4.2 Génération de la progression

La prévision suit cette logique :

1. Les cartes New sont exposées, puis une répétition d'apprentissage courte est prévue le même jour.
2. Les cartes Learning/Relearning avancent de leurs étapes restantes avant une estimation Review.
3. La courbe FSRS prédit le rappel à la date du DS.
4. Si la rétention projetée devient inférieure à la cible, la campagne place une répétition avant le DS, au plus tard la veille.
5. Après chaque réponse réelle, les nouvelles valeurs FSRS sont enregistrées et la projection est reconstruite.

La simulation suppose une note « Bien » pour les réponses futures. C'est une prévision, pas une garantie de réussite ni un engagement d'horaire fixe : si l'élève répond « Encore », « Difficile » ou « Facile », le prochain programme évolue.

### 4.3 Interaction avec la file normale

La campagne ne modifie pas les propriétés FSRS d'une carte. À la date où une tâche de campagne est prévue, la carte est rendue disponible dans la file de révision. Si elle est déjà dans la file, elle n'est pas ajoutée deux fois. Si elle a déjà reçu une réponse pendant le jour de révision actuel, elle n'est pas immédiatement réimposée par la campagne.

Les DS restent également révocables : supprimer un DS supprime son effet futur sur la disponibilité des cartes. Les échéances FSRS natives ne sont pas modifiées par la suppression d'une campagne.

La borne de 16 simulations de prochaines répétitions par carte sert uniquement à plafonner un aperçu de campagne prévisionnel. Ce n'est pas un nombre maximal de répétitions, de cartes ou de minutes.

### 4.4 Limites pédagogiques

La campagne est utile pour faire ressortir les cartes fragiles et organiser le calendrier jusqu'à l'épreuve. Elle ne remplace pas :

- la révision active réelle ;
- l'entraînement aux exercices longs ;
- la correction d'erreurs conceptuelles ;
- la gestion des temps de pause et de sommeil ;
- la vérification que les cartes couvrent réellement le programme du DS.

L'algorithme ne peut pas savoir si le cours a été mal transformé en cartes. La qualité de l'import IA est donc déterminante.

---

## 5. Symboles, formules et génération IA

### 5.1 Convention universelle

V7 utilise deux délimiteurs seulement :

- `\( ... \)` : formule intégrée dans une phrase ;
- `\[ ... \]` : formule affichée séparément.

Exemples :

```tex
L'angle vaut \(\theta=\frac{\pi}{3}\).

\[
\begin{aligned}
u_{n+1}&=u_n+r \\
\vec F&=m\vec a
\end{aligned}
\]
```

Pour la chimie : `\(\ce{H2O}\)`.

Les `$...$` et `$$...$$` ne sont pas détectés par l'application. Ce choix évite que des montants en dollars ou des textes ordinaires soient interprétés accidentellement comme des formules.

### 5.2 Plus de clavier de symboles

Aucun dictionnaire fermé n'est maintenu dans `app.js`. Il n'existe donc plus de logique à mettre à jour lorsqu'une nouvelle notation apparaît. Les commandes TeX standard sont déléguées au moteur MathJax.

MathJax ne prend toutefois pas automatiquement en charge chaque macro privée d'un moteur LaTeX complet. Une macro personnelle comme `\newcommand` définie hors de la carte ou une extension non chargée peut échouer. La convention demande donc à l'IA de privilégier les commandes standard et les extensions explicitement activées.

Extensions configurées : `ams`, `boldsymbol`, `mathtools`, `physics` et `mhchem`, selon le bundle complet MathJax 3.2.1 embarqué.

Documentation des extensions TeX :  
https://docs.mathjax.org/en/v3.2/input/tex/extensions/index.html

### 5.3 Règles du prompt IA

Le prompt intégré demande :
- de suivre strictement le périmètre de la consigne ;
- de préserver notations, hypothèses, unités et conventions du cours ;
- de construire une seule idée vérifiable par carte ;
- de ne pas inventer une réponse lorsque le cours est incomplet ;
- de délimiter toutes les formules en TeX ;
- de ne pas inventer de macro et de ne pas utiliser `$` ;
- de répéter les en-têtes Matière/Chapitre lors de chaque changement de groupe.

Le prompt n'intègre aucune API d'IA. Tu dois utiliser une IA externe, puis importer sa réponse dans FLASH.

---

## 6. Stockage, historique et migration V6.3 → V7

### 6.1 IndexedDB

- Nom de base inchangé : `flash-local-v5`.
- Version de schéma : 4 → 5.
- Stores utilisés : `cards`, `decks`, `settings`, `reviewLogs`.
- Index ajoutés si absents : `reviewLogs.byCard` sur `c`, `reviewLogs.byReviewedAt` sur `t`.

La migration est additive : aucun store ni enregistrement n'est supprimé. Les médias sont stockés sous forme de Blob dans les cartes.

### 6.2 Correction de la mémoire FSRS existante

Pour les cartes identifiées comme calculées par l'ancienne version V6.3 (`FSRS-6.6.2-JS`), V7 cherche les événements de révision espacée correspondants. Une carte n'est recalculée que si :

- l'historique contient au moins un événement ;
- le nombre d'événements correspond à `totalReviews` ;
- le timestamp du dernier événement correspond à `lastReviewedAt`.

Si ces conditions sont réunies, tous les événements sont rejoués dans l'ordre chronologique avec le modèle V7 corrigé. Sinon, les valeurs existantes de stabilité/difficulté sont conservées et la carte est marquée `legacy-memory-preserved-incomplete-history`. Aucun historique manquant n'est reconstruit.

### 6.3 Sauvegarde

L'export JSON contient cartes et médias, chapitres, historique des réponses, plans DS et paramètres du scheduler. Une sauvegarde externe reste essentielle : la persistance IndexedDB est soumise au navigateur, à l'espace disponible, à la suppression de données utilisateur ou au nettoyage du stockage par l'OS.

---

## 7. Interface et expérience d'utilisation

Principes conservés et renforcés :

- thème bleu nuit, noir ardoise et bleu glacier ;
- surface principale unique « Pile du moment » ;
- navigation réduite à Accueil, Réviser, Bibliothèque ;
- statistiques et configuration dans Paramètres ;
- matières et chapitres conservés dans la hiérarchie attendue ;
- zones tactiles confortables, champs à 16 px minimum sur appareils tactiles pour limiter le zoom automatique iOS ;
- respect des préférences de réduction du mouvement et de transparence ;
- vue DS avec métriques, progression détaillée et boutons d'action distincts ;
- états désactivés lorsque le programme est vide, plutôt que des actions affichées comme disponibles.

Les vérifications de rendu responsive dans ce paquet sont statiques et basées sur le CSS. Il reste nécessaire d'essayer l'app sur l'iPhone réel pour valider la hauteur du clavier, les médias, les menus natifs, VoiceOver et les particularités Safari.

---

## 8. Matrice de tests

### 8.1 Tests automatisés exécutés

Commande utilisée :

```bash
node --check app.js
node --check fsrs6.js
node --check exam-campaign.js
node --test tests/*.test.cjs
```

Résultat lors de la préparation du paquet V7 :

```text
Tests: 17
Pass: 17
Fail: 0
```

Couverture :

| Groupe | Cas contrôlés |
|---|---|
| `fsrs6.test.cjs` | 21 poids, courbe de rappel, intervalle, difficulté, stabilité, borne d'oubli, vecteurs de référence et fuzz |
| `scheduler.test.cjs` | lancement chapitre, disponibilité DS, New avec quatre notes, file dynamique, fuzz déterministe et orchestration MathJax |
| `exam-campaign.test.cjs` | nouvelles cartes, répétitions Good simulées, cartes stables, états Learning/Relearning, bornes de date, rollover et étapes courtes |
| `mathjax.test.cjs` | bundle MathJax, fontes locales, fichier de licence |

### 8.2 Vérifications non réalisées

- pas de comparaison exhaustive « même historique, mêmes paramètres, mêmes dates » contre le binaire Rust Anki ;
- pas de compilation ni d'exécution de `fsrs-rs` dans l'environnement de fabrication ;
- pas d'essai manuel sur iPhone 13 Pro / Safari ;
- pas de validation sur chaque navigateur iOS/Android ;
- pas de simulation longue sur un grand jeu de données utilisateur réel ;
- pas de test de restauration avec des médias très volumineux au-delà des assertions du code ;
- pas d'audit externe de sécurité ou de conformité de publication.

### 8.3 Essais d'acceptation conseillés sur appareil

1. Exporter une sauvegarde V6.3, publier V7 à la même adresse puis vérifier les compteurs, cartes, médias et historiques.
2. Ouvrir une carte contenant `\(\theta\)`, `\(\overline{\mathbb{Z}}_n\)`, une matrice et un environnement `aligned`, puis passer en mode avion et rouvrir cette carte.
3. Ajouter une carte issue du prompt IA et vérifier que chaque formule reste visible sans commande brute.
4. Ajouter un DS à J+3 sur deux matières, avec une matière entière et un chapitre isolé dans l'autre ; contrôler le programme, supprimer le DS puis vérifier que les cartes reviennent au calendrier normal.
5. Répondre Encore puis Bien à une carte New et contrôler les retours à 1 min / 10 min ; tester aussi une carte Review qui passe en Relearning.
6. Ouvrir « Pile du moment », poursuivre plusieurs centaines de cartes si elles existent et vérifier qu'aucune limite ou boucle infinie ne bloque la session.
7. Faire une révision blanche échouée puis réussie et vérifier que la mémoire FSRS n'a pas changé.
8. Exporter V7, réinitialiser seulement une copie de test, importer le JSON et comparer les cartes, médias, DS et journaux.

---

## 9. Références techniques externes

### Modèle FSRS

- FSRS-RS v6.6.2 : https://github.com/open-spaced-repetition/fsrs-rs/tree/v6.6.2
- Modèle et équations : https://github.com/open-spaced-repetition/fsrs-rs/blob/v6.6.2/src/model.rs
- Projet FSRS : https://github.com/open-spaced-repetition

### Scheduler Anki

- Dépôt Anki : https://github.com/ankitects/anki
- Revue : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/review.rs
- Apprentissage : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/learning.rs
- Réapprentissage : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/relearning.rs
- Fuzz : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/fuzz.rs
- Étapes : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/steps.rs

### Rendu mathématique

- MathJax 3.2 : https://docs.mathjax.org/en/v3.2/
- Contenu dynamique : https://docs.mathjax.org/en/v3.2/advanced/typeset.html
- Extensions TeX : https://docs.mathjax.org/en/v3.2/input/tex/extensions/index.html

### Fichiers V7 concernés

- `fsrs6.js` : équations FSRS-6, précision f32 approchée et fuzz.
- `app.js` : états du scheduler, journaux, file normale, migration et import IA.
- `exam-campaign.js` : projection de campagne DS.
- `index.html` : configuration MathJax et ressources locales.
- `styles.css` : interface, affichage mathématique et programme DS.
- `sw.js` : cache offline versionné.
- `tests/*.test.cjs` : tests de non-régression.

---

## 10. Verdict final

FLASH V7 constitue une refonte fonctionnelle significative et une base plus robuste à utiliser en test. Les principaux problèmes connus de V6.3 concernant les formules non composées, la difficulté FSRS, le programme DS trop sommaire et la vérification de disponibilité des cartes ont reçu une correction dans le code livré.

Cette livraison ne doit toutefois pas être qualifiée de copie parfaite d'Anki. Pour atteindre ce niveau, il reste à remplacer le port JS par le même moteur Rust compilé en WebAssembly, utiliser son générateur de fuzz, ajouter l'optimiseur (ou définir explicitement des poids fixes) et faire tourner des tests différentiels exhaustifs sur des historiques de référence. Il reste aussi à réaliser les essais sur iPhone réel.

**Recommandation :** considérer V7 comme une version candidate de test avancée, sauvegarder les données avant déploiement, et effectuer la matrice d'acceptation appareil avant d'en faire la version définitive de travail.
