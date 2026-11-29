# Rapport final d'audit — FLASH 6.2.0

Date : 29 novembre 2026  
Périmètre : conservation de la V5, planification FSRS-6, préparation aux DS, bibliothèque, saisie scientifique, interface mobile et PWA.

## 1. Cahier des charges historique repris

| Demande | État dans FLASH 6.2.0 |
|---|---|
| Interface sombre, sobre, bleu/noir, moderne | Conservée et harmonisée ; typographie, espacements, cartes et boutons repris. |
| « Pile du moment » sur l'accueil | Présente ; la grande carte lance directement la révision. |
| Navigation Accueil / Réviser / Bibliothèque | Conservée dans une barre flottante translucide. |
| Bibliothèque Matière → Chapitre → Cartes | Conservée. |
| Création manuelle en chaîne | Conservée : le formulaire reste disponible après l'enregistrement. |
| Import de cartes multi-matières / chapitres | Conservé ; format et consignes IA précisés. |
| Texte, liens, photos, audio et vidéo | Conservés ; fichiers médias enregistrés comme Blobs dans IndexedDB. |
| Aucune limite quotidienne ou de session | Conservée. Les cartes dues restent accessibles ; les étapes courtes peuvent être attendues dans la session. |
| Plusieurs DS et sélections multiples | Conservés : une matière entière ou des chapitres particuliers, avec plusieurs DS simultanés. |
| Révision d'un programme de DS | Conservée, sans modifier l'état mémoire des cartes. |
| Révision blanche | Conservée : les échecs reviennent à la fin ; les réussites sortent de la file ; le calendrier FSRS n'est pas modifié. |
| Statistiques dans Paramètres | Conservées ; comptage du journal ajouté. |
| Sauvegarde / restauration | Conservée ; les nouvelles sauvegardes incluent historique, paramètres et programmes DS. |
| Fonctionnement local et PWA hors ligne | Conservé ; aucun serveur de données ni API distante ajoutée. |
| Suppression de cartes, chapitres et matières | Disponible ; suppression en cascade des cartes, médias et journaux associés. |
| Saisie scientifique étendue | Clavier enrichi et prompt IA aligné sur la syntaxe LaTeX structurée. |
| Prévention du zoom automatique iPhone | Champs éditables à 16 px minimum sur les interfaces tactiles/étroites ; zoom général conservé. |

## 2. Moteur de répétition espacée

### Modèle mémoire

FLASH utilise un port JavaScript navigateur des équations du modèle FSRS-6 correspondant à la référence `fsrs` 6.6.2 utilisée par Anki : 21 poids par défaut, courbe de rappel, stabilité, difficulté, initialisation, mise à jour après oubli, mise à jour après réussite et mise à jour à intervalle nul (révision le même jour). La version du modèle est stockée sur les cartes et événements.

État mémoire par carte :
- **Stability (S)** : durée caractéristique de résistance à l'oubli.
- **Difficulty (D)** : difficulté estimée de la carte.
- **Retrievability (R)** : probabilité estimée de rappel après un temps écoulé.

La fonction de rappel est évaluée depuis S et le temps écoulé. La cible de rétention FSRS normale est réglable dans Paramètres (70 à 97 %, valeur initiale 90 %). Les calculs JavaScript utilisent la précision numérique `Number` (double précision), contrairement à une exécution Rust interne pouvant utiliser `f32` dans certaines opérations : il ne faut donc pas promettre une égalité bit à bit des flottants.

### États de planification

Le planificateur gère séparément les états :
- `new` : carte jamais apprise ;
- `learning` : étapes initiales courtes ;
- `review` : carte entrée dans le calendrier à long terme ;
- `relearning` : réapprentissage après un oubli.

Les étapes par défaut sont alignées sur les valeurs Anki courantes visées dans ce port : apprentissage `1 min, 10 min`, réapprentissage `10 min`. `Encore`, `Difficile`, `Bien`, `Facile` mettent à jour l'état mémoire et l'état de planification. Une carte à réapprendre revient à la fin de la file ; si toutes les autres sont traitées, FLASH affiche l'heure de retour et actualise la session quand l'étape arrive à échéance.

Le calcul de fuzz et ses bornes suivent les règles de dispersion des intervalles d'Anki portées depuis la référence Rust. Les bornes de référence de `fuzz.rs` (2,5 ; 7 ; 17 ; 37 jours) sont couvertes par des tests. La même valeur aléatoire est conservée dans le journal pour rendre le résultat d'une réponse explicable/reproductible.

### Limites explicites de la compatibilité Anki

Cette version reprend le **modèle FSRS-6 et le flux principal de planification**, mais ne constitue pas un clone intégral de toute l'application Anki ni de toutes ses politiques périphériques. En particulier :
- le noyau FSRS est porté en JavaScript à partir de la référence, et non exécuté dans le binaire Rust original ;
- les principales étapes d'apprentissage et de réapprentissage sont implémentées, mais certains cas avancés du scheduler complet (par exemple toutes les politiques de paquets filtrés, suspension automatique des cartes difficiles, restauration d'anciennes versions de scheduler et particularités de fuseau horaire) ne sont pas revendiqués comme identiques ;
- l'optimiseur personnel FSRS n'est pas intégré. FLASH utilise les poids de référence, comme un profil neuf non optimisé. Les journaux sont conservés pour une éventuelle optimisation future après collecte de données suffisantes ;
- il n'existe pas encore de test différentiel exhaustif de chaque transition contre le binaire Rust Anki.

Ne pas confondre « équations FSRS-6 portées » et « équivalence complète de toutes les fonctions du scheduler Anki ».

## 3. Journal compact des révisions

Un magasin IndexedDB `reviewLogs` a été ajouté. Chaque réponse FSRS est conservée séparément de la carte, avec des clés courtes pour limiter le volume :

| Clé | Signification |
|---|---|
| `c`, `t`, `k` | Identifiant carte, horodatage, type (`s` espacée / `w` révision blanche) |
| `g`, `e`, `ms`, `late` | Note 1–4, jours écoulés, durée de réponse, retard |
| `s0`, `d0`, `s1`, `d1`, `r` | Stabilité/difficulté avant et après, rappel estimé |
| `iv0`, `iv1`, `du0`, `du1` | Intervalles et échéances avant/après |
| `st0`, `st1`, `step0`, `step1` | États et étape d'apprentissage avant/après |
| `lr0`, `fz`, `dr`, `m` | Date de révision précédente, facteur fuzz, cible de rétention, version modèle |

L'état de la carte et son événement de révision espacée sont écrits dans une seule transaction IndexedDB. Les tentatives de révision blanche sont identifiées `k='w'` et exclues de tout apprentissage futur des paramètres FSRS. Les nouvelles sauvegardes exportent le journal. Les anciens compteurs agrégés V5 ne permettent pas de reconstituer le détail des réponses passées : le journal commence à la V6.

## 4. Préparation spécifique aux DS

La préparation DS est une **couche indépendante** du moteur mémoire : elle ne modifie ni S, ni D, ni le `dueAt` FSRS normal.

Pour chaque DS futur et chaque carte du périmètre :
1. FLASH estime R à la date du DS avec la stabilité FSRS actuelle.
2. Compare cette estimation à la cible DS réglable (75 à 98 %, valeur initiale 95 %).
3. Si la rétention prévue est inférieure à la cible, calcule le prochain instant où la révision devrait intervenir pour atteindre cette cible.
4. Rend la carte disponible à cette échéance, au plus tard la veille du DS. Le bouton « Réviser tout » d’un DS peut aussi présenter immédiatement chaque carte future de son périmètre une première fois ; son échéance FSRS stockée n’est pas changée avant la réponse, et les éventuelles étapes courtes restent respectées ensuite.
5. Priorise les échéances les plus proches ; les cartes dues naturellement restent également dans la pile.

Aucun `ceil(cartes/jours)` ni quota journalier n'est utilisé. Un même contenu appartenant à plusieurs DS n'est pas dupliqué dans une session normale. Les cartes nouvelles/en apprentissage restent disponibles selon leurs propres étapes courtes. L'option « Réviser tout » permet de lancer tout le périmètre du DS.

Cette stratégie est une extension pédagogique propre à FLASH, pas une fonction native du scheduler Anki.

## 5. Bibliothèque, données et compatibilité

- La base reste `flash-local-v5`, version IndexedDB portée à 3 pour ajouter `reviewLogs` et préserver les magasins historiques `cards`, `decks`, `settings`.
- Les cartes et médias déjà présents sur la même origine GitHub Pages sont conservés pendant la mise à niveau normale.
- La suppression d'un chapitre ou d'une matière supprime aussi les cartes, leurs Blobs médias et leurs journaux ; les scopes DS correspondants sont nettoyés sans transformer un périmètre devenu vide en « toutes les matières ».
- Les sauvegardes JSON version 3 incluent cartes, médias, chapitres, logs, plans DS et paramètres du scheduler ; les versions 1, 2 et 3 sont acceptées à l'import.
- Les cartes et fichiers n'envoient aucune donnée à un serveur. Le service worker met en cache les fichiers de l'application.

## 6. Écriture mathématique et physique

Le clavier propose notamment lettres grecques, relations, opérateurs, ensembles, indices/exposants éditables, fractions, racines, vecteurs, normes, sommes, produits, limites, dérivées, intégrales, probabilités/statistiques et unités SI. Exemples :

- `\\overline{\\mathbb{Z}}`, `\\mathbb{Z}/n\\mathbb{Z}`, `\\bar{Z}_{n}` ;
- `u_{n+1}`, `10^{-3}`, `x_{i,j}^{n+1}` ;
- `\\mathrm{m}\\cdot\\mathrm{s}^{-1}`, `\\mathrm{kg}\\cdot\\mathrm{m}\\cdot\\mathrm{s}^{-2}`, `\\mathrm{mol}\\cdot\\mathrm{m}^{-3}`.

Les touches d'insertion structurée laissent le curseur à l'intérieur des accolades pour compléter la notation. Le prompt Lilia demande de produire la même syntaxe LaTeX structurée.

**Limite de rendu :** le convertisseur MathML est un parseur local léger, pas une implémentation complète de LaTeX. Les environnements complexes (`aligned`, `cases`, macros propres à un cours, tableaux mathématiques) ne sont pas garantis. Pour des expressions usuelles de Terminale, indices, exposants, fractions, racines, ensembles, vecteurs et unités, les tests ciblés passent.

## 7. Interface et ergonomie

- Barre de navigation inférieure flottante, capsule translucide avec flou, saturation, bord lumineux et ombre discrète.
- Barre supérieure et bouton Paramètres traités comme éléments fonctionnels à effet verre.
- La grande carte interactive « Pile du moment » reçoit un reflet et une translucidité légère ; les surfaces de contenu (flashcards, formulaires, texte de cours) restent plus opaques pour préserver le contraste.
- Typographie organisée autour d'une échelle cohérente, largeurs de lecture limitées et espacements réguliers.
- Cibles tactiles principales d'au moins 44–46 px.
- Champs éditables à 16 px minimum sur écrans étroits et appareils tactiles pour prévenir le zoom automatique de Safari iOS ; la possibilité de zoomer la page reste active.
- Repli sans transparence et réduction des animations selon les préférences d'accessibilité du système.

## 8. Vérifications réellement exécutées

| Contrôle | Résultat |
|---|---|
| `node --check app.js` | Réussi |
| `node --check fsrs6.js` | Réussi |
| `node --check sw.js` | Réussi |
| Tests FSRS-6 ciblés | 22 assertions réussies |
| Tests scheduler / DS / maths / import IA | 48 assertions par le banc de tests, tous les tests passent |
| Validation HTML et unicité des IDs | Réussie |
| Références locales `index.html` et assets du Service Worker | Présentes |
| Validation JSON du manifeste | Réussie |
| Zoom navigateur global désactivé | Non : aucun `user-scalable=no` ni `maximum-scale=1` |
| Dépendances script/style distantes | Aucune |

### Non vérifié dans cet environnement

- Pas de test tactile réel dans Safari sur ton iPhone 13 Pro.
- Pas de test complet IndexedDB dans Safari (migration, média Blob, transaction atomique et restauration de grande sauvegarde) ; le code a été revu et les tests logique/syntaxe sont passés, mais ces parcours doivent être contrôlés sur appareil.
- Le navigateur Chromium headless de l'environnement n'a pas fourni un rendu exploitable ; aucune validation visuelle de bout en bout n'est revendiquée.
- Pas de comparaison exhaustive automatique, état par état, avec le binaire officiel Anki.

## 9. Conclusion

FLASH 6.2.0 rassemble les fonctions historiques, le journal détaillé, le port des équations FSRS-6, les étapes principales d'apprentissage/réapprentissage, la dispersion des échéances, la préparation DS indépendante, le clavier scientifique, la suppression hiérarchique, les retouches Liquid Glass et le correctif de zoom des champs.

Il s'agit d'une version installable candidate, avec contrôles statiques et tests ciblés passés. La compatibilité algorithmique doit être décrite comme **FSRS-6 porté et planification principale inspirée du scheduler Anki**, et non comme clone intégral certifié d'Anki. La validation finale de l'expérience iPhone (Safari réel, base locale et tactile) reste à faire sur ton appareil.
