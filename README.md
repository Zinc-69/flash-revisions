## Correctif 7.1.1

La configuration 7.1.0 activait `physics` alors que le bundle `tex-chtml-full.js` ne l’embarque pas. Cela pouvait empêcher MathJax de démarrer. V7.1.1 retire ce package non chargé et incrémente le cache Service Worker. Les cartes et la base locale ne sont pas modifiées.

---

# FLASH V7.1 — flashcards locales et révisions FSRS-6

**Version :** 7.1.0 · **Date :** 1 décembre 2026  
**Plateforme :** PWA installable, pensée pour Safari sur iPhone et les navigateurs de bureau  
**Données :** IndexedDB sur l'appareil, sans compte, sans serveur applicatif et sans API IA intégrée

FLASH V7.1 corrige le cas réel de formule visible en LaTeX brut sur la carte de diffraction : les cartes générées par IA utilisaient `$...$`, alors que V7.0 ne normalisait que `\(...\)` et `\[...\]`. Cette version accepte les quatre délimiteurs, sans activer globalement le dollar dans MathJax et sans confondre les prix ordinaires avec des formules. Elle intègre également le générateur pseudo-aléatoire compatible avec la famille `StdRng` d'Anki, un optimiseur FSRS personnel local dans un Web Worker et des réglages plus complets.

## Fonctionnalités

- Bibliothèque organisée **Matière → Chapitre → cartes**.
- « Pile du moment » : lancement de toutes les cartes disponibles, sans quota journalier ni limite de session.
- Quatre notes **Encore / Difficile / Bien / Facile** et états New, Learning, Review, Relearning.
- Modèle FSRS-6 à 21 paramètres, poids par défaut issus de `fsrs-rs` 6.6.2, mémoire de stabilité/difficulté et rétention souhaitée.
- Fuzz déterministe par carte et répétition, avec flux ChaCha12 / `StdRng` compatible avec la version `rand` référencée par les sources Anki, et les tranches de variation de l'algorithme Anki.
- Optimisation personnalisée locale, sur l'historique des révisions espacées, exécutée dans un Worker ; les poids calculés sont sauvegardés et réutilisés par FSRS et la campagne DS.
- Réglages des étapes Learning/Relearning, rétention visée, rétention DS, intervalle maximal, changement de jour et date minimale de l'historique d'optimisation.
- Programmes DS multi-matières/multi-chapitres, avec projection jour par jour. Les prévisions sont recalculées après les vraies réponses ; elles ne modifient pas elles-mêmes les échéances FSRS.
- Révision blanche indépendante : les échecs reviennent en bas de file, sans écriture sur la mémoire FSRS.
- Création manuelle en chaîne, import structuré depuis une IA externe, pièces jointes média locales et liens.
- Sauvegarde JSON complète, dont médias, cartes, journaux, DS et réglages.
- MathJax 3.2.1 et fontes embarqués pour le fonctionnement hors ligne.

## Installer / mettre à jour

1. Télécharge et décompresse le ZIP V7.1.0.
2. Pour GitHub Pages, publie **le contenu** du dossier à la racine du dépôt (`index.html` doit être à la racine du site).
3. Conserve la même adresse GitHub Pages et le même chemin que précédemment.
4. Sur iPhone, ouvre le site dans Safari puis utilise **Partager → Sur l'écran d'accueil**.
5. Avant chaque mise à jour, exporte une sauvegarde dans **Paramètres → Sauvegardes**. Ne supprime pas les données du site Safari.

Voir `GUIDE-INSTALLATION.md` pour le détail Windows 11 / GitHub Pages.

## Convention mathématique (compatible avec les cartes déjà produites)

Délimiteurs canoniques recommandés pour les futures cartes IA :

- formule dans une phrase : `\( ... \)`
- formule isolée : `\[ ... \]`

Compatibilité rétroactive :

- `$$ ... $$` est converti en formule affichée ;
- `$ ... $` est converti en formule en ligne si son contenu ressemble à une expression mathématique (commande TeX, variable isolée, relation, opérateur, symbole ou nombre isolé).

Le parseur ne transforme pas globalement tout ce qui est entre deux dollars : le texte courant du type `Prix : $2.50 pour le premier, puis $2.00` reste du texte. C'est volontaire : MathJax n'active pas `$...$` par défaut, car les prix créent des collisions. La normalisation est faite avant d'appeler MathJax ; les délimiteurs envoyés au moteur sont toujours `\(...\)` / `\[...\]`.

Le moteur MathJax inclut les commandes et extensions standard embarquées (dont AMS et mhchem). Il n'existe aucun catalogue fermé de symboles. Une macro privée ou une commande non chargée peut malgré tout être invalide : préférer les commandes TeX standards et équilibrer accolades/environnements.

## FSRS-6, fuzz et optimiseur : ce qui est réellement implémenté

### Modèle et scheduler

`fsrs6.js` reproduit le modèle FSRS-6 à 21 paramètres, avec opérations `Math.fround` aux points principaux et tests des vecteurs numériques de référence disponibles. Les paramètres actifs (génériques ou optimisés) sont employés pour l'estimation du rappel, les quatre états proposés après réponse et la projection DS.

Le scheduler de FLASH est un port JavaScript indépendant, pas le binaire Rust d'Anki. Les fonctions transcendantes JavaScript ne garantissent pas la même dernière unité flottante que Rust. La file, les étapes et la gestion de l'apprentissage sont adaptées à FLASH. Une parité intégrale avec tous les comportements Anki n'est pas revendiquée.

### Fuzz

`anki-rng.js` réimplémente le chemin `seed_from_u64`, le générateur ChaCha12 et la conversion `f32` de `rand 0.10.x`, avec tests de vecteurs. Le scheduler utilise un seed stable `fsrsCardId + totalReviews`, à la manière de la graine Anki `CardId + reps`. Comme FLASH utilise des UUID, il génère un entier 64 bits stable de substitution : la séquence pour une carte FLASH n'est donc pas celle d'une carte Anki portant un autre identifiant. Les intervalles et les bornes du fuzz sont alignés ; la parité absolue de toutes les dates n'est pas certifiée. Le replanificateur de deck complet et son équilibrage de charge ne sont pas inclus.

### Optimiseur personnel

Dans **Paramètres → Planification FSRS**, le bouton « Optimiser mes paramètres » lit les logs `k:'s'` et notes 1–4, ignore les réponses de révision blanche, et peut exclure l'historique antérieur à une date choisie. Le calcul se fait localement dans `optimizer-worker.js`, pas sur un serveur. Les paramètres retournés sont bornés, persistés dans `schedulerConfig`, puis directement utilisés par le scheduler et la campagne DS. Un retour aux poids génériques est disponible.

L'optimiseur est une adaptation JavaScript de la méthode d'entraînement FSRS-RS 6.6.2 (initialisation des stabilités, filtrage, perte binaire pondérée, gradients, Adam, régularisation et bornes), pas le crate Rust officiel compilé. Le seed de shuffle d'entraînement, les calculs flottants et certains détails du prétraitement diffèrent de l'upstream : les poids ne sont pas garantis identiques à Anki. Avec peu de données, l'outil conserve les poids génériques ou n'ajuste que les stabilités initiales plutôt que de fabriquer un modèle complet. L'optimisation est manuelle ; un rythme mensuel est suffisant selon le manuel Anki.

Le guide Anki recommande également d'appuyer sur **Encore** en cas d'oubli : **Difficile** est une réussite avec hésitation, pas un échec. La qualité de l'historique compte davantage que de lancer souvent l'optimiseur.

### Réglages présents / différences restantes

| Fonction | FLASH V7.1 | État par rapport à Anki |
|---|---|---|
| FSRS-6 21 paramètres | Oui | Modèle mathématique porté, pas moteur Rust binaire |
| Desired retention | Oui | Global à FLASH, pas un preset par deck |
| Optimisation historique | Oui, Worker local | Port JS, non bit-identique à `fsrs-rs` |
| Ignore-before | Oui | Filtrage temporel de l'échantillon |
| Learning / Relearning steps | Oui | États/queue propres à FLASH ; parité de tous les cas de bord non prouvée |
| Fuzz déterministe | Oui | RNG/interval bounds compatibles ; identifiant de substitution |
| Reschedule on change | Non, échéances existantes conservées | C'est le comportement prudent par défaut recommandé par Anki |
| Load balancer / revlog Anki complet | Non | Écart documenté |
| Presets FSRS multiples par deck | Non | Un profil global FLASH |
| Health check complet Anki + RMSE bins | Non | L'interface affiche le log-loss d'entraînement avant/après lorsque disponible |

Le projet ne prétend donc pas reproduire tous les menus, presets, options quotidiennes, leech handling, filtres et outils d'administration d'Anki. Il vise le cœur FSRS-6 et les fonctions d'étude demandées, sans plafond quotidien.

## Campagne DS

La campagne DS est une projection distincte du calendrier FSRS réel. Elle anticipe des cartes nouvelles, en apprentissage et de révision, puis simule les rappels futurs avec une réponse « Bien ». Elle est recalculée après les réponses réelles. Elle ne modifie pas la stabilité, la difficulté, `dueAt` ou le journal à elle seule. Une borne de prévision évite une simulation sans fin ; ce n'est pas une limite de révision. Aucune limite quotidienne/session n'est imposée.

## Données et migration

La base reste `flash-local-v5`, schéma IndexedDB 5 (identique à V7.0.0). La V7.1 ne change pas le numéro de schéma et ne supprime aucun store. Elle ajoute au besoin `fsrsCardId`, un entier de substitution déterministe pour le fuzz. Les cartes, médias, chapitres, logs, programmes DS et paramètres restent dans IndexedDB. Exporter une sauvegarde avant remplacement reste impératif : Safari/iOS peut supprimer les données locales si l'utilisateur efface les données du site.

## Tests et limites de vérification

Tests exécutés sur le paquet source :

```bash
node --check app.js
node --check fsrs6.js
node --check exam-campaign.js
node --check fsrs-optimizer.js
node --check optimizer-worker.js
node --test tests/*.test.cjs
```

Dernier résultat : **35 tests réussis, 0 échec**. Ils couvrent les vecteurs FSRS-6, la graine/ChaCha12, les formules visibles sur la capture, la protection des prix, l'optimiseur sur un jeu synthétique, les données insuffisantes, le Worker et les ressources hors ligne. Cela ne remplace pas un test tactile sur Safari iOS ni une comparaison différentielle complète avec le binaire Rust officiel d'Anki sur un export réel de revlog.

## Fichiers importants

- `app.js` : vues, IndexedDB, scheduler, file de révision, réglages et import IA.
- `fsrs6.js` : modèle FSRS-6 en JavaScript.
- `anki-rng.js` : seed expansion / ChaCha12 / tirage `f32` et identifiant stable FLASH.
- `fsrs-optimizer.js` / `optimizer-worker.js` : optimisation locale, hors thread UI.
- `math-delimiters.js` : normalisation des délimiteurs IA.
- `exam-campaign.js` : projection de campagne DS.
- `vendor/mathjax/` : moteur MathJax et fontes hors ligne.
- `sw.js` : cache PWA V7.1.0.
- `tests/` : tests automatisés.
- `RAPPORT-AUDIT-FLASH-V7.1.md` : rapport technique et liens officiels.
