# Notices de licences tierces — FLASH V7.1

## MathJax 3.2.1

FLASH embarque MathJax 3.2.1 (TeX-CHTML et fichiers de fontes) dans `vendor/mathjax/`. Le projet MathJax est distribué sous licence Apache License 2.0. La licence de la version embarquée est fournie dans `vendor/mathjax/LICENSE-MATHJAX.txt`.

Projet : https://github.com/mathjax/MathJax  
Documentation des délimiteurs : https://docs.mathjax.org/en/v3.1/input/tex/delimiters.html

## FSRS-RS 6.6.2 — référence mathématique et méthode d'optimisation

FLASH n'embarque pas le crate Rust `fsrs-rs`. `fsrs6.js` et `fsrs-optimizer.js` sont des implémentations JavaScript indépendantes. Les équations et poids FSRS-6, ainsi que des aspects de préparation des données et d'optimisation, sont confrontés à la version amont 6.6.2. L'algorithme d'entraînement est une adaptation et n'est pas garanti identique bit à bit au crate Rust.

Le projet amont est distribué sous licence BSD 3-Clause ; voir la licence à la racine de la version/tag amont : https://github.com/open-spaced-repetition/fsrs-rs/tree/v6.6.2  
Documentation de la version : https://docs.rs/crate/fsrs/6.6.2

## Anki — référence comportementale

FLASH n'embarque pas le code d'Anki. Les états du scheduler, le seed de fuzz et les bornes d'intervalle sont étudiés à partir des sources publiques Anki et de la bibliothèque `rand` mentionnée dans les sources. Le code `anki-rng.js` est une réimplémentation JavaScript des transformations ChaCha12/seed et de la conversion `f32`, mais les UUID FLASH sont convertis en identifiants numériques de substitution ; ce n'est donc pas le même identifiant de carte et pas une identité des tirages carte pour carte.

Anki : https://github.com/ankitects/anki  
Manuel FSRS : https://docs.ankiweb.net/deck-options.html  
FAQ FSRS : https://faqs.ankiweb.net/frequently-asked-questions-about-fsrs.html

Anki est un projet distinct ; son code est publié sous licence AGPL-3.0. FLASH n'est pas distribué par Anki, n'est pas certifié par ses mainteneurs et n'est pas présenté comme un fork du binaire Anki.

## Alternative WASM étudiée

`fsrs-browser` est un projet Rust/WASM pour navigateur, mais le tag npm/cargo référencé `6.6.0` dépend de `fsrs` 6.6.0, et non de la version 6.6.2 utilisée comme référence dans ce projet. Le package `@open-spaced-repetition/binding` actuel permet l'optimisation WASI et l'exécution dans un Worker, mais sa documentation demande un contexte browser cross-origin isolated (COOP/COEP). GitHub Pages ne permet pas de configurer simplement ces en-têtes HTTP ; cette voie n'a donc pas été ajoutée au paquet statique V7.1. Une vraie parité avec l'optimiseur Rust demanderait un build officiel FSRS 6.6.2 en WASM compatible avec les en-têtes de l'hébergement choisi, ou un hébergement configurant ces en-têtes.

Références : https://github.com/open-spaced-repetition/fsrs-browser  
https://github.com/open-spaced-repetition/ts-fsrs/tree/main/packages/binding

## RNG

`anki-rng.js` reproduit en JavaScript les primitives ChaCha12 et `seed_from_u64` documentées par `rand` 0.10.3 / rand_core, avec tests de vecteurs connus. Aucun binaire `rand` n'est distribué. Les références de source sont indiquées dans le rapport d'audit V7.1.

## Runtime applicatif

Aucun framework JS, serveur, service tiers, compte utilisateur ou clé API IA n'est requis. L'application utilise JavaScript natif et les API Web standard (IndexedDB, Service Worker, Web Worker, StorageManager, fichiers locaux).


FLASH 8 conserve les composants FSRS/MathJax et notices de la base 7.1.1. Aucun code Anki supplémentaire n'a été copié dans cette version.
