# FLASH 5.0

Application de flashcards PWA hors ligne, pensée pour iPhone et installable depuis Safari.

## Fonctions
- Accueil avec une « Pile du moment » qui lance directement la révision.
- Bibliothèque hiérarchique : matière → chapitres → cartes.
- Création manuelle en série et import de gros blocs FLASH v4 multi-matières/multi-chapitres.
- Répétition espacée fondée sur le modèle FSRS-6 : stabilité, difficulté, probabilité de rappel et rétention cible de 90 %.
- Révisions sans limite quotidienne ni limite de cartes par session. Une carte ne peut apparaître qu'une fois dans la session en cours ; « Encore » la rend à nouveau disponible après 10 minutes, dans une session ultérieure.
- Plusieurs DS peuvent être programmés et suivis séparément. Chaque DS peut couvrir plusieurs matières et chapitres ; une matière cochée sans chapitre sélectionné signifie toute la matière. Les DS peuvent être supprimés et leur programme entier peut être révisé à la demande.
- Préparation progressive des DS : une quantité quotidienne est ajoutée à la pile en fonction du nombre de cartes concernées et du temps restant, sans plafond global de cartes par jour (hors cartes déjà révisées aujourd'hui).
- Révision blanche multi-matières / multi-chapitres ; les échecs reviennent à la fin de la file sans modifier FSRS.
- Médias stockés en Blob dans IndexedDB.
- Sauvegarde/restauration JSON locale.
- Service worker hors ligne.

## Algorithme
FLASH 5 applique les équations FSRS-6 avec les 21 poids de référence publiés et une rétention souhaitée de 90 %. Ces paramètres de référence ne sont pas optimisés à partir d'un historique personnel. La planification des DS est une couche distincte : elle ajoute progressivement des cartes en avance, sans modifier artificiellement leur état FSRS. Il n'existe aucun plafond quotidien ni aucune limite de cartes par session. Les cartes notées « Encore » sont reprogrammées à 10 minutes et ne reviennent pas dans la session en cours. Les sessions sont lancées manuellement ; l'application n'envoie pas de notifications.

## Stockage
Les cartes, paramètres et médias sont enregistrés dans IndexedDB dans le navigateur de l'appareil. Aucune API distante n'est utilisée pour les données d'étude. Utiliser Paramètres pour vérifier le stockage et exporter une sauvegarde.

## Déploiement gratuit
Publier les fichiers du dossier racine dans un dépôt GitHub public puis activer GitHub Pages sur `main` / `/(root)`. Ouvrir l'URL HTTPS dans Safari iPhone puis Partager → Sur l'écran d'accueil.


## FLASH 5.0 — nouveautés

- Révisions espacées sans plafond quotidien ni limite de cartes par session.
- Préparation progressive des DS sans quota global de cartes.
- FSRS-6 avec estimation de la probabilité de rappel, difficulté et stabilité.
- Dispersion déterministe des intervalles (fuzz) sans raccourcir sous l'intervalle antérieur lorsqu'il augmente.
- Prompt IA plus flexible pour synthèses ciblées, propriétés, méthodes et exercices corrigés.
- Rendu MathML local des notations LaTeX courantes et clavier de symboles Terminale.
- Base locale neuve `flash-local-v5`.


## Références techniques et scientifiques

- [Algorithme FSRS-6 — Open Spaced Repetition](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm) : modèle DSR, courbe d'oubli et poids de référence.
- [Documentation Anki — FSRS](https://docs.ankiweb.net/deck-options.html#fsrs) : rétention cible, paramètres, optimisation à partir de l'historique et recommandations sur les étapes courtes.
- [Source Anki — répartition/fuzz des échéances](https://github.com/ankitects/anki/tree/main/rslib/src/scheduler) : contraintes de dispersion et équilibrage des échéances. FLASH utilise ici un fuzz déterministe simplifié, pas tout le moteur de répartition d'Anki.
- [Méta-analyse en classe (2026)](https://doi.org/10.1007/s10648-026-10225-5) : 53 études, 7 303 élèves/étudiants ; effets moyens positifs de la récupération active, de la pratique distribuée et de l'entrelacement.

**Précision sur la personnalisation :** FLASH utilise les poids de référence FSRS-6, non des poids entraînés sur ton historique. L'optimisation personnelle d'Anki demande plusieurs centaines de réponses enregistrées ; FLASH ne prétend donc pas personnaliser statistiquement les 21 paramètres. FSRS-7 reste expérimental et n'est pas le scheduler de production d'Anki ; FSRS-6 est retenu pour rester aligné sur Anki.
