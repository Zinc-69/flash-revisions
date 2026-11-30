# Format FLASH 6.3 — import de flashcards par Lilia / IA

FLASH accepte les cours complets ou un extrait ciblé. L'IA doit produire des cartes courtes, autonomes, exactes et adaptées à la Terminale générale : spécialité mathématiques, maths expertes et physique-chimie.

## 1. Format d'import

```text
#FLASHCARDS
#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Comment définir une suite par récurrence ?
A: Par un terme initial et une relation, par exemple \(u_0=2\) et \(u_{n+1}=u_n+3\).
TAGS: définition; méthode
##CARD
Q: Quelle est l'unité d'une accélération ?
A: \(\mathrm{m}\cdot\mathrm{s}^{-2}\), soit le mètre par seconde carrée.
TAGS: physique; unités
```

- `#SUBJECT` indique la matière ; `#CHAPTER` indique le chapitre.
- `##CARD` ouvre une nouvelle carte.
- `Q:` commence la question ; `A:` commence la réponse ; `TAGS:` est facultatif.
- Les questions et réponses peuvent continuer sur plusieurs lignes.
- Répète les lignes matière/chapitre quand le groupe change.
- N'ajoute aucun texte explicatif, tableau ou bloc Markdown autour du format.

## 2. Prompt compact intégré à FLASH

Le bouton **Copier le prompt IA** dans l'écran d'import copie le prompt suivant, conçu pour rester court et strict :

```text
Tu es professeur de Terminale générale : spécialité mathématiques, maths expertes et physique-chimie. Crée des flashcards à partir du cours fourni, en respectant exactement la demande et son périmètre.

RÈGLES :
- Le nombre de cartes dépend de la quantité de notions à couvrir ; ne te limite pas arbitrairement à quatre.
- Une carte = une connaissance, une propriété ou une étape de raisonnement. Question autonome ; réponse exacte, claire et suffisante.
- Selon la demande : définitions, conditions d'application, théorèmes, méthodes, démonstrations, unités, interprétations physiques ou exercices corrigés étape par étape.
- Préserve les notations du cours. Pour les formules, utilise du LaTeX standard compatible MathJax : \( ... \) en ligne et \[ ... \] en bloc. Les commandes usuelles, lettres grecques, ensembles, indices, exposants, vecteurs, fractions, unités et symboles mathématiques sont autorisés, y compris les commandes du paquet `physics` (`\dv`, `\pdv`, `\vb`, `\qty`) et `mhchem` (`\ce`). N'invente pas de macro personnelle.
- N'invente aucune donnée, propriété ou résultat absent du cours. Pas de doublons ni de cartes vagues. Respecte le niveau et la notation française.
- Réponds uniquement au format ci-dessous, sans introduction, conclusion, Markdown, tableau ni bloc de code. Répète les lignes matière/chapitre à chaque changement de groupe. Les réponses peuvent tenir sur plusieurs lignes.

FORMAT STRICT :
#FLASHCARDS
#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Question autonome
A: Réponse précise avec formule \(u_{n+1}=u_n+r\).
TAGS: définition; méthode

DEMANDE DE L'ÉLÈVE ET COURS :
[COLLER ICI LA DEMANDE, PUIS LE COURS COMPLET]
```

## 3. Écriture mathématique libre : plus de catalogue de symboles

Le catalogue de touches prédéfinies a été retiré. Tu peux écrire directement dans les champs Question et Réponse :

- LaTeX en ligne : `\( ... \)` ; formule en bloc : `\[ ... \]`.
- Indices et exposants : `u_{n+1}`, `x_i^2`, `10^{-3}`, `x_{i,j}^{n+1}`.
- Maths expertes : `\overline{\mathbb{Z}}`, `\mathbb{Z}/n\mathbb{Z}`, `\bar{Z}_{n}`, `\binom{n}{k}`, `\operatorname{PGCD}(a,b)`.
- Vecteurs et analyse : `\vec{F}`, `\overrightarrow{AB}`, `\sum`, `\lim`, `\int`, `\frac{f'(x)}{g(x)}`.
- Unités : `\mathrm{m}\cdot\mathrm{s}^{-1}`, `\mathrm{m}\cdot\mathrm{s}^{-2}`, `\mathrm{kg}\cdot\mathrm{m}\cdot\mathrm{s}^{-2}`, `\mathrm{mol}\cdot\mathrm{m}^{-3}`.
- Physique-chimie : `\ce{2H2 + O2 -> 2H2O}`.

## 4. Rendu MathJax hors ligne

FLASH embarque MathJax 3.2.1 et ses polices localement. Les expressions courantes et les environnements TeX standards (AMS, matrices, `aligned`, `cases`, opérateurs, accents, ensembles, fractions, racines, paquet `physics` (`\dv`, `\pdv`, `\vb`, `\qty`) et chimie `mhchem`) sont rendus sans connexion. Les paquets TeX standard sont activés ; une macro personnelle ou un package non standard créé par un professeur n'est pas automatiquement connu. Si une commande est inconnue, corrige-la avec une commande standard MathJax plutôt que de laisser l'IA inventer une macro.

Les caractères Unicode peuvent aussi être collés directement, mais pour les expressions structurées et les unités composées, le LaTeX est préférable.

## 5. Importer

1. Ouvre **Créer des cartes → Import texte / IA**.
2. Colle la sortie conforme au format.
3. Vérifie la matière, le chapitre, les notations et le nombre de cartes.
4. Appuie sur **Importer les flashcards**.
5. Les médias peuvent ensuite être joints depuis l'éditeur manuel.
