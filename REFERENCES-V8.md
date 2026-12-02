# Références techniques — FLASH 8.0.0

Les pages ci-dessous sont les références publiques consultées le 2 décembre 2026. La version FSRS ciblée pour FLASH reste FSRS-6, comme demandé ; la branche `main` des dépôts peut évoluer après cette date.

## Anki — code source et manuel

- Dépôt Anki : https://github.com/ankitects/anki
- Scheduler FSRS / états Review : https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/review.rs
- Structure CardType / CardQueue (New, Learn, Review, Relearn, Suspended, buried) : https://github.com/ankitects/anki/blob/main/rslib/src/card/mod.rs
- FAQ officielle sur l'algorithme et les transitions : https://github.com/ankitects/anki/blob/main/docs-site/faqs/what-spaced-repetition-algorithm.mdx
- Options du scheduler : https://github.com/ankitects/anki/blob/main/docs-site/manual/deck-options.mdx
- Licence Anki : https://github.com/ankitects/anki/blob/main/LICENSE

## FSRS

- Implémentation Rust, scheduler et optimiseur : https://github.com/open-spaced-repetition/fsrs-rs
- Guide d'utilisation et API `next_states` / `compute_parameters` : https://github.com/open-spaced-repetition/fsrs-rs#readme
- Releases et versions : https://github.com/open-spaced-repetition/fsrs-rs/releases
- Licence FSRS-RS : https://github.com/open-spaced-repetition/fsrs-rs/blob/main/LICENSE

## MathJax

- Documentation MathJax 3 : https://docs.mathjax.org/en/v3.2-latest/
- TeX input : https://docs.mathjax.org/en/v3.2-latest/input/tex/index.html

## Interprétation pour FLASH

Le modèle FSRS-6 décrit la mémoire (difficulté, stabilité, rappel prédit) et calcule les états futurs. Le scheduler Anki ajoute autour de ce modèle une machine à états de cartes, des options de presets, les étapes d'apprentissage/réapprentissage, la gestion des cartes suspendues/enterrées, des échéances anticipées/tardives, le fuzz, les leeches et des règles de charge. Il faut comparer séparément ces couches : une parité des équations FSRS n'implique pas une parité du scheduler Anki.

FLASH 8 ajoute uniquement la suspension réversible demandée et une présentation réorganisée ; son moteur FSRS reste le port JavaScript V7.1.1. Cette version ne doit donc pas être présentée comme une implémentation intégrale certifiée du scheduler Anki.
