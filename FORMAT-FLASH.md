# Format FLASH v2 — standard d'import de flashcards

Le format FLASH v2 est volontairement lisible par un humain et facile à générer par une IA. Il ne demande que la matière et le chapitre : toutes les cartes portant ces deux mêmes informations sont automatiquement regroupées dans le même ensemble.

## Structure

```text
#FLASHCARDS:2
#SUBJECT: Physique-chimie
#CHAPTER: Les ondes
##CARD
Q: Qu'est-ce qu'une onde mécanique ?
A: La propagation d'une perturbation dans un milieu matériel, sans transport global de matière.
TAGS: définition; cours
##CARD
Q: Quelle est l'unité de la fréquence ?
A: Le hertz (Hz).
TAGS: unité; formule
```

## Règles

1. `#FLASHCARDS:2` identifie la version du format.
2. `#SUBJECT` donne la matière.
3. `#CHAPTER` donne le chapitre.
4. Chaque carte commence par une ligne `##CARD`.
5. `Q:` marque le début de la question.
6. `A:` marque le début de la réponse.
7. `TAGS:` est facultatif ; sépare les tags par `;` ou `,`.
8. Les questions et réponses peuvent contenir plusieurs lignes.
9. Les lignes vides sont autorisées.
10. `---CARD---` est également accepté comme séparateur de carte.

Le format FLASH v1 reste accepté : son ancien champ `#DECK` est ignoré. Les cartes sont désormais regroupées par matière et chapitre, sans nom de pile.

## Conseils pour produire de bonnes cartes

- Une question teste une seule connaissance importante.
- La question est autonome et sans ambiguïté.
- La réponse est courte mais exacte.
- Conserve les unités, les conditions, les dates et les exceptions importantes.
- Évite les doublons et les questions trop larges.
- N'invente aucune information absente du cours.

## Prompt IA

Dans FLASH, ouvre **Créer → Import texte / IA → Copier le prompt IA**. Colle le prompt dans ton assistant IA, ajoute ton cours à la fin, puis demande une sortie conforme à FLASH v2. Copie toute la réponse produite dans le champ d'import de FLASH.

## Limites

L'import texte transporte les questions, réponses et tags. Il ne transporte pas directement les fichiers audio, images ou vidéos. Après l'import, tu peux ajouter ces médias en ouvrant chaque carte dans la bibliothèque et en la modifiant.
