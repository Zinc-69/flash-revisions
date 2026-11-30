# Rapport d'audit — FLASH 6.3.0

## 1. Résumé exécutif

Cette version corrige plusieurs défauts concrets de la V6.2 et apporte un rendu mathématique complet hors ligne. Elle conserve les données de la V5/V6.2 sur la même origine, sans réinitialiser la base. Elle est une **candidate de publication**, pas une certification d'équivalence intégrale avec Anki : l'optimiseur personnel FSRS et les tests réels sur iPhone restent à faire.

## 2. Cahier des charges repris

| Besoin | État dans 6.3.0 |
|---|---|
| Accueil épuré, Pile du moment qui démarre directement | Conservé |
| Bibliothèque Matière → Chapitre → Cartes | Conservée |
| Création en chaîne | Conservée |
| Médias locaux et liens | Conservés |
| Aucune limite quotidienne / session | Conservée |
| 4 réponses dès une nouvelle carte | Vérifié par test |
| FSRS-6.6.2 et étapes New/Learning/Review/Relearning | Port JS, tests ciblés |
| Journal détaillé et compact | Conservé / transaction atomique |
| DS multiples, matières et chapitres multi-sélection | Conservés et améliorés |
| Préparation DS fondée sur la rétention prédite | Améliorée, cible DS distincte |
| Révision blanche indépendante | Conservée |
| Import IA multi-matières / chapitres | Conservé, prompt resserré |
| Notations maths/physique libres | MathJax complet local ; catalogue retiré |
| Suppression matière/chapitre et historique associé | Conservée, suppression groupée |
| Liquid Glass et typographie | Barre inférieure flottante, Pile du moment, hiérarchie et espacements |
| Zoom Safari iOS | Champs tactiles à 16 px ; zoom manuel conservé |
| Stockage local / sauvegarde / hors ligne | Conservés, index du journal vérifiés à la migration |

## 3. Défauts corrigés

### 3.1 Compteurs et actions de révision

- Le compteur d'un chapitre utilisait auparavant le seul champ `dueAt`, alors que la Pile du moment applique aussi la couche DS. Les nombres sont désormais calculés depuis `getDueCards()`, la source de disponibilité utilisée par la session. Les cartes rendues disponibles par le DS avant leur échéance FSRS normale sont marquées comme accessibles dans la session, y compris depuis la Pile du moment.
- « Réviser ce chapitre » filtrait les cartes mais ne lançait pas correctement une session. L'action démarre maintenant la session immédiatement à partir de la liste comptée.
- Le bouton de révision du chapitre est désactivé si aucune carte n'est disponible.
- Si une nouvelle carte devient due pendant qu'une étape courte attend, la session réconcilie sa file avec les nouvelles cartes disponibles au lieu d'afficher une pause trompeuse. Les nouvelles cartes DS ajoutées en cours de session reçoivent aussi le marqueur d'accès anticipé nécessaire.
- Un DS dont le programme est vide affiche « Programme vide » et son bouton est désactivé.

### 3.2 Programmation des DS

La couche DS estime la probabilité de rappel à la date du contrôle et calcule une date de disponibilité distincte du `dueAt` FSRS. Le seuil d'intervalle est arrondi vers le bas pour ne pas repousser une carte après le dernier jour entier où la rétention cible est encore atteignable. La couche DS n'écrit pas dans les variables de mémoire FSRS.

### 3.3 Historique et stockage

- Schéma IndexedDB porté de 3 à 4 sans changer le nom de base `flash-local-v5`.
- Création/vérification des index `reviewLogs.byCard` et `reviewLogs.byReviewedAt`.
- Suppression des cartes et de leurs événements par une transaction groupée via l'index `byCard`, au lieu d'une succession de transactions carte par carte. Seul le nombre d'événements est chargé au démarrage ; l'historique complet n'est chargé qu'à l'export de sauvegarde.
- Une réponse FSRS est enregistrée avec l'état de la carte dans une même transaction. Une erreur de stockage ne doit pas faire avancer la file en mémoire.
- Les champs d'historique restent compacts : grade, temps, intervalle, due dates, états, mémoire, rappel estimé, facteur fuzz, cible de rétention et version du modèle.

### 3.4 Notations et IA

- Le catalogue manuel de symboles a été entièrement retiré.
- MathJax 3.2.1 `tex-chtml-full` et ses polices sont embarqués et pré-cachés par le Service Worker.
- Lilia reçoit un prompt plus court, centré sur l'exactitude, le périmètre, la notation du cours et le format strict d'import.
- Douze formules représentatives (barre sur ensembles, `aligned`, unités SI, chimie `mhchem`, PGCD, vecteurs, sommes, limites) sont testées avec l'API MathJax.

## 4. Algorithme : ce qui est fidèle et ce qui ne l'est pas encore

La référence Anki dans le dépôt courant est le crate FSRS 6.6.2. Le port `fsrs6.js` (journalisé sous `FSRS-6.6.2-JS`) reprend le modèle FSRS-6 à 21 poids : initialisation de stabilité/difficulté, courbe de rappel, mise à jour après succès/oubli et mise à jour intra-journalière. Les transitions principales utilisent les quatre notes, les étapes 1 min / 10 min et 10 min, ainsi que les règles de dispersion d'intervalles confrontées au code Rust d'Anki.

La couche d'apprentissage/réapprentissage reste une réimplémentation JavaScript. Le port utilise la précision `Number` et n'est pas garanti bit-à-bit identique au binaire Rust. Les politiques périphériques avancées d'Anki (tous presets, toutes fonctions de paquets filtrés, suspension/leech, migration complète de toutes versions) ne sont pas toutes reproduites.

**L'optimiseur personnel FSRS n'est pas intégré.** Les poids restent les valeurs de référence. Le journal permet de construire les séries de notes et de durées nécessaires, mais FLASH ne les entraîne pas encore. Le projet officiel `fsrs-browser` fournit un optimiseur WASM pour navigateur, mais la branche consultée est en version 6.6.0 et dépend de `fsrs` 6.6.0, alors que le dépôt Anki épingle `fsrs` 6.6.2. Je n'ai pas intégré un optimiseur d'une autre version. Il faut aligner le code `fsrs-browser` sur 6.6.2, compiler le WASM, puis valider les mêmes revlogs et paramètres avant d'activer l'optimisation locale.

## 5. Interface

- Barre inférieure flottante à coins arrondis, transparence, saturation et flou Liquid Glass.
- Reflet léger sur la carte « Pile du moment » ; surfaces de texte et flashcards plus opaques pour préserver le contraste.
- Alignements et tailles de textes harmonisés ; textes secondaires remontés à une taille plus lisible.
- Champs éditables à 16 px sur appareils tactiles/écrans étroits pour éviter le zoom automatique Safari iOS. Le zoom manuel de page reste autorisé.
- Repli sans transparence et réduction d'animations pris en compte.

## 6. Tests exécutés

Commandes :

```bash
node --check app.js
node --check fsrs6.js
node --check sw.js
node --test tests/*.test.cjs
```

Résultats au dernier passage :

- 6 sous-tests Node : réussis, 0 échec.
- 22 assertions FSRS-6 ciblées : réussies.
- 12 expressions TeX représentatives rendues par MathJax côté Node : aucune erreur `merror`.
- Tests scheduler : transitions, quatre boutons de nouvelle carte, lancement de révision de chapitre, ajout des cartes devenues dues pendant une session, périmètres DS et seuil DS fractionnaire.
- Vérifications de syntaxe JavaScript : réussies.

La conversion des 12 formules a été exécutée séparément avec l'API Node de MathJax 3.2.1 ; le test fourni vérifie que le bundle, les polices et la licence locales sont présents. Ces vérifications ne constituent pas un test de rendu tactile Safari.

## 7. Non vérifié sur appareil

- Migration IndexedDB réelle depuis la base V5/V6.2 sur Safari iOS.
- Lecture/écriture de médias Blob volumineux et sauvegarde/restauration de grande taille sur iPhone.
- Mise à jour du Service Worker et premier lancement hors ligne sur iPhone.
- Affichage visuel, interactions tactiles, taille des formules et zoom sur iPhone 13 Pro.
- Comparaison exhaustive de chaque transition contre le binaire Rust Anki.

Le navigateur de test disponible dans cet environnement n'a pas fourni un parcours visuel exploitable. Aucune validation physique Safari n'est revendiquée.

## 8. Conclusion

FLASH 6.3.0 est plus cohérente et robuste que 6.2 sur les compteurs, les sessions, la couche DS, le stockage et les notations. Elle peut être testée comme candidate sur l'appareil après sauvegarde. Elle ne doit cependant pas être décrite comme « identique à Anki » tant que l'optimiseur WASM officiel, les comparaisons différentielles complètes et les tests Safari réels ne sont pas intégrés.


## 9. Références techniques consultées

- Anki `Cargo.toml` : dépendance épinglée `fsrs = 6.6.2` — https://github.com/ankitects/anki/blob/main/Cargo.toml
- Anki scheduler (états, fuzz, learning/relearning) — https://github.com/ankitects/anki/tree/main/rslib/src/scheduler/states
- Licence Anki — https://github.com/ankitects/anki/blob/main/LICENSE
- FSRS-RS et licence BSD-3-Clause — https://github.com/open-spaced-repetition/fsrs-rs
- FSRS Browser (optimiseur WASM ; branche consultée 6.6.0) — https://github.com/open-spaced-repetition/fsrs-browser
- Apple Human Interface Guidelines — Materials / Liquid Glass — https://developer.apple.com/design/human-interface-guidelines/materials
- Apple Human Interface Guidelines — Typography — https://developer.apple.com/design/human-interface-guidelines/typography
- iOS Safari et taille minimale des champs — https://docs.flutter.dev/ui/accessibility/web-accessibility
