# Format FLASH v1 — standard d'import de flashcards

Ce format est volontairement lisible par un humain et simple à produire par une IA. Il est enregistré en texte brut et ne dépend d'aucun modèle d'IA.

## Structure

```text
#FLASHCARDS:1
#SUBJECT: Physique-chimie
#CHAPTER: Les ondes
#DECK: Définitions et propriétés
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

1. `#FLASHCARDS:1` indique la version du format.
2. `#SUBJECT`, `#CHAPTER` et `#DECK` renseignent la matière, le chapitre et la pile.
3. Chaque flashcard commence par une ligne `##CARD`.
4. `Q:` marque le début de la question.
5. `A:` marque le début de la réponse.
6. `TAGS:` est facultatif ; sépare les tags par `;` ou `,`.
7. La question et la réponse peuvent contenir plusieurs lignes. Le texte continue jusqu'au prochain champ reconnu ou à la prochaine carte.
8. Les lignes vides sont autorisées.
9. L'importeur accepte aussi `---CARD---` comme séparateur de carte.
10. Les préfixes `Q:`, `A:` et `TAGS:` au début d'une ligne sont réservés au format. Évite de les employer comme texte littéral en première colonne dans le contenu.

## Conseils pédagogiques pour produire de bonnes cartes

- Une question = une seule notion testée.
- La question doit être compréhensible sans relire le cours.
- Réponse courte, exacte et autonome.
- Conserver les unités, les conditions, les dates et les exceptions importantes.
- Éviter les questions vagues (« Explique le chapitre »), les réponses interminables et les doublons.
- Pour les démonstrations, créer des cartes séparées pour les étapes et les idées-clés plutôt qu'une réponse gigantesque.
- Ne pas inventer d'information absente du cours.

## Prompt IA conseillé

Dans FLASH, ouvre **Créer → Import texte / IA → Copier le prompt IA**. Le prompt complet est alors copié dans le presse-papiers. Colle-le dans ton assistant IA, ajoute ton cours à la fin, puis demande une sortie conforme à FLASH v1. Copie toute la réponse produite dans le champ d'import.

## Limites de l'import texte

Le format texte importe les questions, réponses et tags. Il ne transporte pas directement les fichiers audio, images ou vidéos. Ajoute ces médias après import en ouvrant la carte depuis sa pile et en la modifiant.
