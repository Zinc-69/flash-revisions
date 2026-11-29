# Format FLASH v3

Le format accepte un seul gros bloc contenant autant de matières et de chapitres que nécessaire. L'application crée automatiquement chaque chapitre et range chaque carte selon les dernières métadonnées `#SUBJECT` et `#CHAPTER` rencontrées.

```text
#FLASHCARDS:3
#SUBJECT: Physique-chimie
#CHAPTER: Les ondes
##CARD
Q: Qu'est-ce qu'une onde mécanique ?
A: La propagation d'une perturbation dans un milieu matériel.
TAGS: définition; cours

#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Qu'est-ce qu'une suite arithmétique ?
A: Une suite dont la différence entre deux termes consécutifs est constante.
TAGS: définition
```

Règles :
- `#SUBJECT:` définit la matière des cartes suivantes.
- `#CHAPTER:` définit le chapitre des cartes suivantes.
- Répéter ces deux lignes dès qu'on change de matière ou de chapitre.
- `##CARD` ouvre une nouvelle carte.
- `Q:` introduit la question ; `A:` introduit la réponse ; `TAGS:` est facultatif.
- Les questions et réponses peuvent s'étendre sur plusieurs lignes.
- Les cartes et médias ajoutés ensuite sont stockés localement dans IndexedDB sur l'appareil.
