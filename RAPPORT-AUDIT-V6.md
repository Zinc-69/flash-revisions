# Rapport d'audit — FLASH 6.0, étape de consolidation

Date : 29 novembre 2026

## 1. Exigences historiques à conserver

| Exigence | Situation constatée dans la V5 | Situation dans cette étape V6 |
|---|---|---|
| Interface sombre, sobre, bleue/noire | Présente | Conservée ; retouches ciblées seulement |
| Accueil « Pile du moment » qui lance directement la révision | Présent | Conservé |
| Matière → Chapitre → Cartes | Présent | Conservé |
| Création manuelle en chaîne | Présente | Conservée |
| Import de cartes multi-matières / chapitres | Présent | Conservé ; prompt et format scientifique précisés |
| Photos, audio, vidéo et liens | Présents, médias en Blob IndexedDB | Conservés |
| Pas de limite quotidienne ni de session | Présent | Conservé ; aucune limite ajoutée |
| Plusieurs DS et sélections multi-matières / chapitres | Présents | Conservés |
| Révision complète d'un programme de DS | Présente via « Réviser tout » | Conservée |
| Révisions blanches avec échecs en fin de file | Présentes | Conservées ; tentatives désormais journalisées séparément |
| Statistiques dans Paramètres | Présentes | Conservées, compteur du journal ajouté |
| Export / import de sauvegarde | Présents | Conservés ; format V2 avec journal et import V1 toujours accepté |
| PWA hors ligne / GitHub Pages | Présents | Conservés ; version du cache augmentée |

## 2. Modifications réellement effectuées

### Journal des révisions

- Nouveau store IndexedDB `reviewLogs`, avec index sur l'identifiant de carte et l'heure.
- Schéma compact : `c` carte, `t` horodatage, `g` note 1–4, `e` temps écoulé en jours, `ms` durée de réponse, `late` retard, `s0/d0` état mémoire avant, `s1/d1` état après, `r` rappel estimé, `iv0/iv1` intervalles, `du0/du1` échéances, `st0/st1` états, `m` version de modèle, `k` type d'événement.
- `k='s'` désigne une révision espacée ; `k='w'` désigne une tentative de révision blanche. Les tentatives blanches ne doivent pas être utilisées pour entraîner FSRS.
- Écriture de la carte et de son événement de révision espacée dans une seule transaction IndexedDB.
- Le journal est exporté avec les cartes, les médias, les plans de DS et le journal. L'import convertit aussi les anciens journaux à champs longs vers le schéma compact.
- Le journal ne peut commencer qu'au déploiement de cette V6 : les compteurs agrégés V5 ne permettent pas de reconstituer des réponses historiques qui n'ont jamais été enregistrées.

### Bibliothèque

- Suppression d'une matière entière, avec confirmation explicite, et suppression de tous ses chapitres, cartes, médias et événements de journal.
- Suppression d'un chapitre est désormais accessible depuis sa page de détail ; suppression d'une carte continue de fonctionner. Leur historique associé est également supprimé pour éviter les orphelins.
- Les plans de DS sont nettoyés lorsqu'une matière entière est supprimée.

### Mathématiques et physique

- Clavier élargi : alphabet grec étendu, relations, opérateurs, ensembles, notation de barre/conjugué, vecteurs, normes, suites, sommes, produits, limites, dérivées, intégrales, racines et unités SI.
- Les indices et exposants sont insérés sous forme LaTeX éditable (`_{...}`, `^{...}`), avec curseur replacé dans les accolades pour compléter la notation.
- Les unités peuvent être saisies avec `\\mathrm{...}\\cdot\\mathrm{...}^{-1/-2/...}`.
- Le prompt IA exige désormais la même syntaxe structurée que le clavier manuel, afin que l'IA ne remplace pas les notations par des caractères Unicode d'exposant/indice difficiles à modifier.
- Le parseur MathML reste un parseur local léger, pas un moteur LaTeX intégral. Les notations complexes de type `aligned`, `cases` ou macros personnalisées restent hors garantie.

### iPhone et interface

- Les champs de formulaire et la recherche passent à 16 px minimum sur petit écran. C'est le correctif CSS standard pour éviter le zoom automatique de Safari iOS lorsqu'un champ a une police inférieure à 16 px.
- Les lignes de suivi des DS utilisent un alignement vertical centré et une disposition plus stable.
- Le zoom global de la page n'est pas désactivé : l'utilisateur garde la possibilité de zoomer manuellement.

## 3. Ce qui n'est pas encore équivalent à Anki

Cette étape **n'a pas encore remplacé le scheduler V5**. Les formules FSRS-6 et poids de référence sont présents, et le journal permet de commencer à collecter des événements, mais les écarts suivants restent à traiter avant de parler de parité :

1. Intégrer/porter la bibliothèque de référence `fsrs` 6.6.2 utilisée par Anki, plutôt que conserver une implémentation maison.
2. Reproduire les transitions et structures d'état `New`, `Learning`, `Review`, `Relearning`.
3. Reproduire les règles des étapes d'apprentissage et de réapprentissage et le mode de planification à court terme.
4. Reproduire le calcul exact des intervalles, contraintes d'ordre des quatre notes, arrondis, maximum d'intervalle et fuzz/seed d'Anki.
5. Faire des tests différentiels : pour des états et historiques identiques, les aperçus Again/Hard/Good/Easy doivent correspondre à ceux du moteur de référence.
6. Ajouter l'optimiseur FSRS local seulement après collecte d'un volume suffisant de journaux espacés fiables. Les tentatives blanches doivent être exclues de l'entraînement.

## 4. Amélioration DS pour dépasser une simple copie d'Anki

Le moteur FSRS doit rester le modèle de mémoire. La préparation des DS doit être une couche séparée et ne jamais falsifier stabilité, difficulté, probabilité de rappel ou échéance FSRS.

La prochaine conception recommandée :

- Pour chaque DS, calculer la probabilité de rappel estimée à la date du DS pour chaque carte du périmètre.
- Prioriser les cartes dont la probabilité de rappel prévue à cette date passe sous la rétention cible, en tenant compte des erreurs et de la difficulté.
- Construire une trajectoire de préparation à rebours depuis la date du DS, en répartissant les rappels sur les jours disponibles et en évitant les répétitions inutiles le même jour.
- Gérer plusieurs DS simultanément : une carte appartenant à plusieurs programmes ne doit pas être dupliquée dans une session, mais doit tenir compte de la date la plus proche et de la demande de rétention la plus exigeante.
- Garder « Réviser tout » comme voie sans quota, et ne jamais imposer de plafond journalier.
- Afficher séparément le calendrier FSRS normal et la préparation DS afin que l'utilisateur comprenne pourquoi une carte est proposée en avance.

La V5 utilise encore une quantité quotidienne simplifiée (`ceil(cartes du périmètre / jours restants)`). Ce calcul devra être remplacé par la prévision de rappel à la date de l'évaluation.

## 5. Contrôles effectués sur cette étape

- `node --check app.js` : réussi.
- Analyse syntaxique HTML de `index.html` : réussie.
- Validation JSON de `manifest.webmanifest` : réussie.
- Tests ciblés du parseur MathML : indices `u_{n+1}`, puissances `10^{-3}`, ensemble barré `\\overline{\\mathbb{Z}}`, unité `\\mathrm{m}\\cdot\\mathrm{s}^{-2}`, racine cubique `\\sqrt[3]{x}` : réussis.
- Test de navigateur complet et test réel sur iPhone/Safari : non réalisés. Le lancement Chromium dans cet environnement n'a pas fourni un rendu exploitable ; il ne faut donc pas prétendre avoir validé le comportement tactile sur l'iPhone.
- Migration IndexedDB réelle, transaction de journal et sauvegarde/restauration complète : pas encore testées sur un navigateur réel. Les contrôles effectués sont statiques et ciblés.

## 6. Conclusion de l'audit

Les fonctions historiques sont préservées dans le code de cette étape, les améliorations de saisie scientifique, suppression de matières, zoom iOS et journal sont ajoutées. **La demande centrale d'un scheduler identique à Anki n'est pas encore terminée** : cette archive est un point de contrôle de développement, pas une livraison finale à installer comme version de production. La V5 reste la référence stable tant que l'intégration et les tests différentiels du moteur FSRS 6.6.2 ne sont pas achevés.
