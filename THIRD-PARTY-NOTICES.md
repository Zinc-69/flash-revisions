# Notices de licences tierces — FLASH V7

## MathJax 3.2.1

FLASH V7 embarque MathJax 3.2.1 (bundle TeX-CHTML et fichiers de fontes) dans `vendor/mathjax/`. Le projet MathJax est distribué sous licence Apache License 2.0. Le texte de licence de la version embarquée est fourni dans `vendor/mathjax/LICENSE-MATHJAX.txt`.

Projet : https://github.com/mathjax/MathJax
Documentation : https://docs.mathjax.org/en/v3.2/

## FSRS-RS 6.6.2 — référence mathématique

FLASH n'embarque pas le crate Rust `fsrs-rs`. `fsrs6.js` est une implémentation JavaScript indépendante des équations FSRS-6 et des poids de référence publiés dans le dépôt `open-spaced-repetition/fsrs-rs`, version/tag 6.6.2. Le dépôt de référence est sous licence BSD 3-Clause (consulter le fichier LICENSE de la version upstream).

Référence : https://github.com/open-spaced-repetition/fsrs-rs/tree/v6.6.2

## Anki — référence de comportement du scheduler

FLASH n'embarque pas le code source Anki. Son comportement de planification a été comparé aux sources publiques Anki pour les états Learning, Review, Relearning et le fuzz. Anki est un projet libre distinct ; ses sources et sa licence GPL-3.0 sont consultables ici : https://github.com/ankitects/anki

Ce projet FLASH n'est pas distribué par Anki, n'est pas un fork du binaire Anki et ne prétend pas être certifié par ses mainteneurs.

## Dépendances

Aucun framework JS, serveur, service tiers, compte utilisateur ou API IA n'est requis pour exécuter FLASH. Le runtime applicatif est du JavaScript natif et des APIs web standards.
