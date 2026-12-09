# Third-party notices — FLASH V10.0.0

FLASH V10 embarque MathJax 3.2.1 et contient des implémentations JavaScript indépendantes des équations FSRS ainsi que de certains comportements observables du scheduler Anki. Conserver les licences et mentions ci-dessous lors de la redistribution.

## MathJax

- Projet : https://github.com/mathjax/MathJax
- Version : 3.2.1 (bundle local et fontes CHTML)
- Licence : https://github.com/mathjax/MathJax/blob/master/LICENSE

## FSRS / Open Spaced Repetition

- Référence algorithmique FSRS-7 : https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
- Référence bibliothèque : https://github.com/open-spaced-repetition/fsrs-rs
- Licence FSRS-RS : BSD 3-Clause https://github.com/open-spaced-repetition/fsrs-rs/blob/main/LICENSE
- FLASH V10 n'embarque PAS le crate Rust FSRS-RS, le binding WASI officiel de l'optimiseur, ni ts-fsrs. `fsrs7.js` est un port JavaScript indépendant des équations publiques.
- `fsrs6.js` est conservé comme moteur de compatibilité pour les cartes V9 à historique incomplet.

## Anki

- Dépôt : https://github.com/ankitects/anki
- Licence : AGPL-3.0-or-later https://github.com/ankitects/anki/blob/main/LICENSE
- FLASH V10 n'inclut ni ne copie les sources `rslib` du scheduler Anki. Les liens vers le dépôt sont fournis pour audit comportemental et compatibilité.
- Toute incorporation future de code Anki doit faire l'objet d'une analyse de compatibilité avec l'AGPL avant publication.

## Apple Human Interface Guidelines

Le design s'inspire des principes publiés par Apple, sans utiliser de code ou d'actif propriétaire d'Apple : https://developer.apple.com/design/human-interface-guidelines/materials
