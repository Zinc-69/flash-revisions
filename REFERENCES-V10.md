# Références techniques — FLASH V10 / FSRS-7

Sources consultées le 9 décembre 2026. Elles distinguent la spécification du modèle, l'API/optimiseur, et le scheduler Anki actuellement épinglé.

## Modèle FSRS-7

1. **Open Spaced Repetition — The Algorithm (wiki officielle)**  
   https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm  
   Référence générale des équations FSRS et de leur évolution.

2. **ts-fsrs — FSRS-7 model guide**  
   https://open-spaced-repetition.github.io/ts-fsrs/guide/model/fsrs-7  
   Décrit les 34 poids, `(stability, stabilityFast, difficulty)`, les deux courbes, le mélange, les mises à jour, les temps fractionnaires et le solveur d'intervalle.

3. **ts-fsrs — migration to v6 and FSRS-7**  
   https://open-spaced-repetition.github.io/ts-fsrs/guide/migration  
   Explique la migration séparée d'API et de modèle, et le rejeu de l'historique pour reconstruire l'état FSRS-7.

4. **ts-fsrs — API / quick start**  
   https://open-spaced-repetition.github.io/ts-fsrs/guide/quick-start  
   Référence de l'utilisation du scheduler, des cartes et paramètres.

## Optimiseur FSRS

5. **ts-fsrs — optimizer overview**  
   https://open-spaced-repetition.github.io/ts-fsrs/guide/optimizer/  
   L'optimiseur utilise `@open-spaced-repetition/binding`, convertit un CSV de journaux en éléments d'entraînement, apprend les poids et rapporte une évaluation temporelle. Pour FSRS-7, le jeu produit 34 poids et conserve les temps fractionnaires.

6. **FSRS-RS repository**  
   https://github.com/open-spaced-repetition/fsrs-rs  
   Bibliothèque Rust de référence du projet Open Spaced Repetition. Elle n'est pas intégrée dans ce paquet V10.

7. **ts-fsrs repository**  
   https://github.com/open-spaced-repetition/ts-fsrs  
   Package TypeScript / documentation de modèle et scheduler ; non embarqué comme dépendance dans V10.

## Anki

8. **Anki repository — Cargo.toml**  
   https://github.com/ankitects/anki/blob/main/Cargo.toml  
   Le workspace consulté épingle `fsrs = 6.6.2`. Il faut donc distinguer FSRS-7 comme cible Open Spaced Repetition de la version de FSRS actuellement épinglée dans Anki main.

9. **Anki source — scheduler**  
   https://github.com/ankitects/anki/tree/main/rslib/src/scheduler  
   Source du scheduler Rust et de sa machine d'états. Non incorporée à FLASH V10.

10. **Anki manual — deck options**  
    https://docs.ankiweb.net/deck-options.html  
    Documentation des profils et options de planification.

## Rendu mathématique et expérience

11. **MathJax 3 documentation**  
    https://docs.mathjax.org/en/v3.2/  
    Le bundle MathJax 3.2.1 est conservé localement dans le paquet V10.

12. **Apple Human Interface Guidelines — Materials**  
    https://developer.apple.com/design/human-interface-guidelines/materials  
    Référence d'inspiration pour limiter l'effet verre aux contrôles et à la navigation, sans réduire la lisibilité du contenu.

## Licences

- Anki : AGPL-3.0-or-later — https://github.com/ankitects/anki/blob/main/LICENSE
- FSRS-RS : BSD 3-Clause — https://github.com/open-spaced-repetition/fsrs-rs/blob/main/LICENSE
- MathJax : https://github.com/mathjax/MathJax/blob/master/LICENSE

FLASH V10 ne copie pas le scheduler Anki `rslib` et n'embarque pas le crate FSRS-RS ou le binding WASI. `fsrs7.js` est une implémentation JavaScript indépendante des équations publiques ; les liens ci-dessus documentent le comportement visé.
