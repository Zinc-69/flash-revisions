# Third-party notices — FLASH V9.0.0

FLASH V9 embarque MathJax 3.2.1 et contient des implémentations JavaScript indépendantes des comportements FSRS/Anki. Les bibliothèques et licences doivent être conservées lors de la redistribution.

## MathJax

- Projet : https://github.com/mathjax/MathJax
- Licence : https://github.com/mathjax/MathJax/blob/master/LICENSE
- Version embarquée : 3.2.1 (bundle local et fontes CHTML)

## FSRS

- Référence algorithmique : https://github.com/open-spaced-repetition/fsrs-rs
- Licence du projet Rust : BSD 3-Clause https://github.com/open-spaced-repetition/fsrs-rs/blob/main/LICENSE
- FLASH V9 n'embarque pas le crate Rust officiel ; son code JavaScript est une implémentation indépendante inspirée des équations et des comportements documentés.

## Anki

- Dépôt : https://github.com/ankitects/anki
- Licence du code Anki : AGPL-3.0-or-later https://github.com/ankitects/anki/blob/main/LICENSE
- FLASH V9 n'inclut ni ne copie les sources `rslib` du scheduler Anki. Les liens vers le dépôt sont fournis pour audit comportemental et compatibilité.
- Toute incorporation future de code Anki doit faire l'objet d'une analyse de compatibilité avec l'AGPL avant publication.

## Apple Human Interface Guidelines

Le design s'inspire des principes publiés par Apple, sans utiliser de code ou d'actif propriétaire d'Apple : https://developer.apple.com/design/human-interface-guidelines/materials
