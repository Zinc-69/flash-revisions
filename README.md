# FLASH 6.3.0

FLASH est une PWA de flashcards en français, installable depuis Safari sur iPhone et publiable gratuitement sur GitHub Pages. Les cartes, médias, réglages, programmes de DS et journaux sont stockés localement dans IndexedDB. Aucun backend ni compte externe n'est nécessaire.

## Fonctionnalités conservées

- Accueil avec la grande carte **Pile du moment**, qui lance directement la révision.
- Navigation Accueil / Réviser / Bibliothèque dans une barre inférieure Liquid Glass flottante.
- Bibliothèque hiérarchique **Matière → Chapitre → Cartes**, avec suppression d'un chapitre ou d'une matière et de leurs données associées.
- Création manuelle en chaîne, import de plusieurs cartes et prompt Lilia.
- Cartes avec texte, liens, images, audio et vidéo locaux.
- Aucune limite quotidienne ni limite de session.
- Quatre évaluations dès la première présentation d'une nouvelle carte : Encore, Difficile, Bien, Facile.
- Programmes de DS multiples, périmètres multi-matières/chapitres, suppression et bouton « Réviser tout ».
- Révision blanche : les échecs reviennent en fin de file ; les essais blancs ne changent pas le calendrier FSRS.
- Statistiques, réglages de rétention, sauvegarde et restauration dans Paramètres.
- Service Worker et ressources mathématiques intégralement embarquées pour le hors-ligne.

## Moteur de répétition : précision et limites

`fsrs6.js` porte en JavaScript les équations FSRS-6 et les 21 poids de référence correspondant au crate `fsrs` 6.6.2 référencé par Anki. Le marqueur de modèle des journaux est `FSRS-6.6.2-JS` pour distinguer ce port de la bibliothèque Rust native. `app.js` gère les états `new`, `learning`, `review` et `relearning`, les étapes par défaut 1 min / 10 min et 10 min, les intervalles fuzz et le journal détaillé. Les quatre notes sont proposées même sur une nouvelle carte.

La logique principale a été confrontée au code public du scheduler Anki, notamment aux calculs de fuzz et aux transitions d'apprentissage/réapprentissage. Elle reste un **port JavaScript indépendant**, pas une exécution du binaire Rust Anki ni une égalité bit à bit : JavaScript utilise `Number` (double précision), et toutes les fonctions périphériques d'Anki ne sont pas reproduites.

**L'optimiseur personnel FSRS n'est pas encore intégré.** FLASH utilise donc les poids de référence, comme un profil neuf non optimisé. Le journal conserve les notes, durées, intervalles, états et variables mémoire pour rendre possible une future optimisation locale. Le projet officiel `fsrs-browser` fournit un optimiseur WASM pour navigateur, mais sa branche consultée dépend de `fsrs` 6.6.0, tandis qu'Anki épingle 6.6.2. Je ne l'ai donc pas embarqué sans aligner et reconstruire cette dépendance ; FLASH n'entraîne pas encore ses poids sur ton historique.

## Préparation des DS

La couche DS est distincte du calendrier FSRS : elle estime la rétention prévue à la date du contrôle, compare cette probabilité à une cible DS réglable et rend les cartes menacées disponibles au dernier jour entier sûr, au plus tard la veille du DS. Elle ne modifie pas artificiellement la stabilité, la difficulté ou l'échéance FSRS normale. « Réviser tout » peut présenter une fois toutes les cartes du programme, même si elles ne sont pas encore échues. Il n'y a pas de quota journalier.

## Écriture mathématique et physique

Le catalogue manuel de symboles a été retiré. Lilia et l'utilisateur écrivent directement du LaTeX standard entre `\( ... \)` et `\[ ... \]`, ou collent des caractères Unicode. Le moteur MathJax 3.2.1 est embarqué avec ses polices et son jeu complet de paquets TeX : ensembles, barres, indices, exposants, vecteurs, matrices, environnements `aligned`, opérateurs, unités et notation chimique `\ce{...}`. Les macros personnelles non standard ne sont pas garanties ; le prompt demande donc des commandes MathJax standard.

## Stockage et migration

- Base locale : `flash-local-v5`, schéma IndexedDB 4.
- La migration V6.3 conserve les magasins existants et ajoute/vérifie les index `reviewLogs.byCard` et `reviewLogs.byReviewedAt`.
- Le journal compact est append-only ; seul son compteur est chargé au démarrage. L'historique complet reste dans IndexedDB et n'est lu qu'à la demande d'une sauvegarde. La suppression d'une carte/matière/chapitre et de son historique est réalisée en transaction groupée indexée.
- Sauvegarde JSON : cartes, médias, chapitres, journaux, programmes DS et réglages.
- Les compteurs V5 ne permettent pas de reconstituer les réponses anciennes ; le journal détaillé ne commence qu'à partir de son activation.

**Avant mise à jour :** exporter une sauvegarde depuis Paramètres et conserver le fichier hors de Safari.

## Tests locaux

Avec Node.js 22 ou version récente :

```bash
node --check app.js
node --check fsrs6.js
node --check sw.js
node --test tests/*.test.cjs
```

Les tests automatisés couvrent les équations FSRS-6 et le fuzz, les transitions principales, les sessions de chapitre, les quatre réponses d'une nouvelle carte, les cartes qui deviennent dues pendant une session, le seuil DS et la présence des ressources MathJax hors ligne. Douze expressions représentatives ont également été converties avec MathJax 3.2.1 pendant la vérification de construction.

## Limites de validation

Les tests Node et statiques ne remplacent pas un test tactile réel dans Safari sur iPhone. La migration IndexedDB sur une base V5 réelle, les pièces jointes Blob, la restauration d'une sauvegarde volumineuse et le cache hors ligne doivent encore être vérifiés sur l'appareil. L'optimiseur FSRS et la parité complète avec toutes les fonctions avancées d'Anki ne sont pas inclus.

Voir `RAPPORT-AUDIT-V6.md`, `GUIDE-INSTALLATION.md`, `FORMAT-FLASH.md` et `THIRD-PARTY-NOTICES.md`.
