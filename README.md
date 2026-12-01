# FLASH V7 — flashcards locales et révisions FSRS-6

**Version :** 7.0.0 · **Date :** 1 décembre 2026  
**Plateforme :** PWA web installable, pensée pour Safari sur iPhone et les navigateurs de bureau  
**Données :** IndexedDB local, sans compte, sans serveur applicatif et sans API IA intégrée

FLASH V7 reprend la base fonctionnelle de la version 6.3, mais renforce le scheduler FSRS-6, corrige le moteur mathématique et ajoute une véritable projection de préparation aux DS. Le projet reste autonome : le code, les scripts, MathJax et ses fontes sont locaux.

## Fonctionnalités principales

- Bibliothèque organisée par **Matière → Chapitre → cartes**.
- « Pile du moment » : lancement direct de toutes les cartes disponibles, sans quota journalier ni limite de session.
- Révision espacée avec les quatre réponses **Encore / Difficile / Bien / Facile**, les états New, Learning, Review et Relearning, des étapes courtes et un journal local des réponses.
- Préparation aux DS : plusieurs échéances, sélection de matières et de chapitres, progression prévisionnelle par jour et mise à disposition des cartes ciblées.
- Révision blanche : les cartes échouées reviennent en fin de file ; cette activité ne modifie pas les états FSRS.
- Création manuelle en chaîne, import structuré depuis une IA externe, pièces jointes locales et liens.
- Export/import d'une sauvegarde JSON incluant les médias, les cartes, les journaux, les DS et les réglages.
- Rendu mathématique MathJax embarqué : TeX délimité, environnements AMS et extension mhchem.

## Installation rapide

1. Télécharge et décompresse le ZIP.
2. Pour GitHub Pages, place **le contenu** du ZIP à la racine du dépôt publié (le fichier `index.html` doit être à la racine du site).
3. Publie le dépôt et ouvre la même adresse GitHub Pages que précédemment.
4. Sur iPhone, ouvre le site dans Safari puis utilise **Partager → Sur l'écran d'accueil**.
5. Avant toute mise à jour, exporte une sauvegarde depuis **Paramètres → Sauvegardes**. Ne supprime pas les données du site Safari et ne change pas de domaine/chemin de déploiement.

Le guide `GUIDE-INSTALLATION.md` donne les étapes Windows 11 / GitHub Pages et le contrôle de migration.

## Mathématiques et notation IA

Les formules sont conservées sous forme TeX et composées par MathJax. Utilise seulement les deux délimiteurs canoniques :

- inline : `\( ... \)`
- formule isolée : `\[ ... \]`

Exemple : `L'angle vaut \(\theta=\frac{\pi}{3}\).`

Exemple affiché :

```tex
\[
\begin{aligned}
u_{n+1} &= u_n+r \\
\vec F &= m\vec a
\end{aligned}
\]
```

Il n'y a pas de catalogue de symboles. Les commandes TeX standard (grec, fractions, indices, exposants, ensembles, flèches, intégrales, matrices, etc.) sont envoyées à MathJax. En chimie, l'extension mhchem permet par exemple `\(\ce{H2O}\)`. Les délimiteurs `$...$` et `$$...$$` ne sont volontairement pas interprétés pour éviter les collisions avec les prix et les textes ordinaires. Voir `FORMAT-FLASH.md` pour le prompt complet.

## Ce que signifie réellement « FSRS-6 compatible »

Le modèle numérique utilise les 21 poids de référence FSRS-6 publiés avec `fsrs-rs` 6.6.2. Les fonctions de rappel, stabilité initiale, difficulté, croissance après réussite, décroissance après oubli, mises à jour à court terme et intervalle cible ont été portées en JavaScript avec arrondis `Math.fround` aux opérations principales. Des vecteurs de référence publiés par FSRS-RS sont testés.

**Ce n'est pas le moteur Rust officiel d'Anki.** Les fonctions transcendantes JavaScript (`Math.exp`, `Math.log`, `Math.pow`) peuvent différer de l'implémentation Rust de quelques ULP. Le fuzz d'Anki utilise un générateur aléatoire Rust `StdRng` initialisé à partir de la carte et du nombre de répétitions ; FLASH utilise un hachage JavaScript déterministe. Les bornes et la logique de fuzz sont alignées, mais les intervalles fuzzés ne sont pas garantis identiques carte pour carte.

FLASH ne contient pas l'optimiseur FSRS d'Anki : il utilise les poids de référence, pas des poids appris sur ton historique. Il ne reproduit pas toutes les options Anki (équilibrage de charge / load balancer, optimisations avancées de sous-paquets, leech handling, tous les paramètres de deck et tous les modes de prévisualisation). Le code source officiel est la référence pour les différences ; voir le rapport d'audit.

La formulation honnête est donc : **modèle FSRS-6 basé sur les poids et formules de référence 6.6.2, scheduler JavaScript inspiré des transitions Anki documentées et testé sur des vecteurs de référence ; pas une copie binaire ni une parité intégrale certifiée d'Anki.**

## Préparation DS

La campagne DS est une **projection** distincte de l'ordonnanceur réel : elle simule les étapes de cartes nouvelles/en apprentissage puis les prochains rappels à partir de FSRS-6 et de la rétention cible du DS. Les rappels futurs simulés supposent une réponse « Bien » ; la projection est reconstruite après chaque vraie réponse. Le programme prévoit des tâches par date jusqu'à la veille du DS.

Quand un jour de campagne arrive, les cartes du jour sont ajoutées à la file normale, une seule fois dans la session courante. Une carte déjà répondue pendant le jour de révision Anki n'est pas immédiatement remise en file par la campagne. Une réponse réelle met à jour son état FSRS et son échéance normale ; la campagne ne modifie jamais la stabilité, la difficulté, `dueAt` ou l'historique à elle seule.

La limite de 16 prévisions futures par carte est une borne d'affichage/simulation pour éviter une boucle infinie sur un même élément ; ce n'est **pas** une limite de révision ou de session. Le système de révision ne pose pas de plafond quotidien.

## Données et migration

La base reste `flash-local-v5`; le schéma IndexedDB passe de 4 à 5. L'upgrade ajoute les index manquants de l'historique, sans supprimer les stores, cartes, médias, chapitres, journaux ou réglages.

Pour les cartes V6.3 dont l'historique complet est disponible, FLASH rejoue les réponses enregistrées avec la correction de difficulté FSRS V7. Si l'historique est incomplet, la mémoire existante est conservée et marquée comme migration partielle : aucun historique n'est inventé. Les autres cartes et les échéances sont préservées.

**Toujours exporter une sauvegarde avant de remplacer les fichiers du site.** Le stockage navigateur reste soumis aux politiques d'éviction du système. La sauvegarde JSON est le seul moyen de restauration indépendant de l'appareil.

## Tests automatisés

Depuis le dossier du projet :

```bash
node --check app.js
node --check fsrs6.js
node --check exam-campaign.js
node --test tests/*.test.cjs
```

Le pack V7 a été contrôlé avec ces tests Node : référence FSRS-6.6.2, règles de fuzz, transitions, disponibilité des cartes DS, prévisions, insertion dynamique MathJax et présence des ressources hors ligne. Cela vérifie les fonctions de façon automatisée mais pas le rendu tactile sur iPhone réel, le comportement de chaque version Safari ni une comparaison différentielle complète avec le binaire Rust d'Anki.

## Fichiers importants

- `app.js` : vues, IndexedDB, scheduler, file de révision et import IA.
- `fsrs6.js` : modèle FSRS-6 indépendant en JavaScript.
- `exam-campaign.js` : planificateur prévisionnel des DS.
- `vendor/mathjax/` : moteur MathJax et fontes hors ligne.
- `sw.js` : cache PWA versionné.
- `tests/` : tests automatisés.
- `RAPPORT-AUDIT-FLASH-V7.md` : analyse technique, écarts et références source.

