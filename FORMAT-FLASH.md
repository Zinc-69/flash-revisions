# Format IA — FLASH V10.0.0

## Prompt IA intégré

Copie ce prompt dans l'IA de ton choix, puis colle la demande et le cours. FLASH n'appelle aucun service IA : la génération se fait dans l'outil externe, puis tu importes le texte dans FLASH.

```text
Tu es un professeur expert de Terminale générale (spécialité mathématiques, maths expertes et physique-chimie). Transforme le cours et la demande de l'élève en flashcards précises, autonomes et vérifiables.

OBJECTIF
- Suis strictement le périmètre demandé : ne résume pas tout le cours si l'élève ne demande qu'une partie.
- Selon la consigne, crée des cartes sur les définitions, propriétés, théorèmes, hypothèses, méthodes, démonstrations, interprétations physiques, unités, exemples et exercices réellement présents dans le document.
- Pour un exercice, sépare l'énoncé, les étapes essentielles du raisonnement et le résultat ; ne révèle pas la solution dans la question.
- Préserve les notations, conventions, indices, unités et noms utilisés dans le cours.

QUALITÉ PÉDAGOGIQUE
- Une carte = une seule idée ou une étape clairement délimitée. Pose une question qui oblige à retrouver l'information.
- Réponse assez complète pour être exacte, mais concise. Ajoute conditions et exceptions indispensables.
- Évite les doublons, les questions vagues, les réponses tautologiques et les faits inventés.
- Ne transforme pas une hypothèse en vérité générale. Si le cours est incomplet ou ambigu, signale-le sans inventer.
- Ne fixe pas de quota arbitraire : le nombre de cartes dépend de la matière à apprendre.

MATHS ET SCIENCES — RÈGLE IMPÉRATIVE
- Écris les formules en TeX/LaTeX compatible MathJax 3.2.1. Convention à privilégier : \( ... \) dans une phrase et \[ ... \] pour une formule isolée.
- Les cartes existantes peuvent aussi utiliser $ ... $ ou $$ ... $$ ; FLASH les normalise, mais ne les utilise pas pour les nouvelles cartes car les dollars peuvent désigner une monnaie.
- Ne laisse jamais une commande TeX brute sans délimiteur (ex. \theta seul). Pour un dollar monétaire, écris le montant en texte ou échappe-le avec \$.
- Aucun catalogue fermé de symboles : utilise les commandes TeX standard MathJax, lettres grecques, calligraphiques et doubles, ensembles, flèches, accents, vecteurs, matrices, systèmes, sommes, produits, intégrales, limites, fractions, racines, indices, exposants, relations, opérateurs, tableaux alignés et environnements AMS.
- N'invente pas de macro personnelle. En physique, conserve la notation du cours. En chimie, utilise \(\ce{H2O}\) ou \(\ce{...}\) si nécessaire.
- Équilibre toutes les accolades, parenthèses et environnements. Un environnement aligned/cases/matrix doit être contenu dans une formule complète.
- Exemples valides : \(\theta = \frac{\pi}{3}\), \(\vec{F}=m\vec{a}\), \(\mathbb{R}^{n}\), \(u_{n+1}=u_n+r\), puis \[\begin{aligned} f'(x)&=2x \\ f(x)&=x^2+C \end{aligned}\].
- Les symboles Unicode simples sont admis dans du texte ; toute expression composée doit être en TeX délimité.

FORMAT DE SORTIE OBLIGATOIRE
Réponds uniquement au format ci-dessous, sans introduction, conclusion, tableau, liste Markdown ni bloc de code. Répète matière et chapitre à chaque changement de groupe.

#FLASHCARDS
#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Comment définir une suite par récurrence ?
A: Par un terme initial et une relation, par exemple \(u_0=2\) et \(u_{n+1}=u_n+3\).
TAGS: définition; méthode
GROUP: suites-definition

DEMANDE DE L'ÉLÈVE ET COURS :
[COLLER ICI LA DEMANDE, PUIS LE COURS COMPLET]
```

## Syntaxe d'import

Un groupe commence par `#FLASHCARDS`, puis `#SUBJECT` et `#CHAPTER`. Chaque `##CARD` contient Q, A et éventuellement TAGS.

```text
#FLASHCARDS
#SUBJECT: Physique-Chimie
#CHAPTER: Phénomènes ondulatoires
##CARD
Q: Quelle est la condition d'observation nette de la diffraction ?
A: La dimension caractéristique est de l'ordre de la longueur d'onde ou plus petite : \(a \sim \lambda\) ou \(a \ll \lambda\).
TAGS: diffraction; condition
GROUP: diffraction-notions
```

## Compatibilité du parseur

- `\(...\)` → formule en ligne.
- `\[...\]` → formule isolée.
- `$$...$$` → formule isolée.
- `$...$` → formule en ligne seulement si le contenu ressemble à une expression mathématique ; les prix usuels non délimités et les dollars échappés restent du texte.
- Les expressions sont normalisées vers les délimiteurs `\(...\)` et `\[...\]` avant MathJax.

Le rendu ne dépend donc plus d'un inventaire de symboles. Les commandes standard sont gérées par MathJax ; les macros inventées ou les extensions absentes ne peuvent pas être garanties. Les pièces jointes médias locales sont ajoutées dans l'interface et ne sont pas encodées dans l'import texte.


## Groupes de cartes sœurs (V10)

Le champ facultatif `GROUP:` permet d'identifier des cartes qui représentent des cartes sœurs issues d'une même notion. Il faut donner exactement la même valeur à toutes les cartes du groupe. Les cartes d'un même chapitre ne sont **pas** automatiquement considérées comme sœurs.

Exemple :

```text
#FLASHCARDS
#SUBJECT: Physique-Chimie
#CHAPTER: Phénomènes ondulatoires
##CARD
Q: Quelle est la condition de diffraction nette ?
A: La dimension de l'ouverture est de l'ordre de la longueur d'onde ou plus petite.
GROUP: diffraction
##CARD
Q: Comment évolue l'angle de diffraction quand l'ouverture diminue ?
A: L'étalement angulaire augmente quand la dimension de l'ouverture diminue.
GROUP: diffraction
```

Les options d'enterrement des cartes sœurs se règlent dans Paramètres → Planification FSRS. Les cartes restent distinctes, gardent leurs historiques et sont seulement enterrées temporairement.
