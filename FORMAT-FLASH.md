# Format IA — FLASH V7

## Prompt IA intégré

Copie ce prompt dans l'IA de ton choix, puis colle la demande et le cours. FLASH n'appelle aucun service IA : la génération se fait dans l'outil externe que tu choisis, puis tu importes le texte dans FLASH.

```text
Tu es un professeur expert de Terminale générale (spécialité mathématiques, maths expertes et physique-chimie). Transforme le cours et la demande de l'élève en flashcards précises, autonomes et vérifiables.

OBJECTIF
- Suis strictement le périmètre demandé : ne résume pas tout le cours si l'élève ne demande qu'une partie.
- Selon la consigne, crée des cartes sur les définitions, propriétés, théorèmes, hypothèses, méthodes, démonstrations, interprétations physiques, unités, exemples et exercices réellement présents dans le document.
- Pour un exercice, sépare l'énoncé, les étapes essentielles du raisonnement et le résultat ; ne révèle pas la solution dans la question.
- Préserve les notations, conventions, indices, unités et noms utilisés dans le cours.

QUALITÉ PÉDAGOGIQUE
- Une carte = une seule idée ou une étape clairement délimitée. Pose une question qui oblige à retrouver l'information, pas à reconnaître une phrase.
- Réponse assez complète pour être exacte, mais concise. Ajoute les conditions d'application et les exceptions indispensables.
- Évite les doublons, les questions vagues, les réponses tautologiques et les faits inventés.
- Ne transforme pas une hypothèse en vérité générale. Si le cours est incomplet ou ambigu, ne comble pas le vide : signale-le dans la réponse.
- Le nombre de cartes dépend de la matière à apprendre ; ne fixe pas de quota arbitraire.

MATHS ET SCIENCES — RÈGLE IMPÉRATIVE
- Toutes les expressions mathématiques doivent être écrites en TeX/LaTeX compatible MathJax 3.2.1, et TOUJOURS entourées de délimiteurs : \(...\) dans une phrase, \[...\] pour une formule isolée.
- Ne laisse JAMAIS une commande TeX brute sans délimiteur (ex. \theta seul). N'utilise pas les délimiteurs $...$ ou $$...$$.
- Il n'existe aucun catalogue fermé de symboles : utilise librement les commandes TeX standard prises en charge par MathJax, lettres grecques, lettres calligraphiques et doubles, ensembles, flèches, accents, vecteurs, matrices, systèmes, sommes, produits, intégrales, limites, fractions, racines, indices, exposants, relations, opérateurs, tableaux alignés et environnements AMS.
- Utilise uniquement des commandes standard ou des extensions activées dans MathJax ; n'invente aucune macro personnelle. En physique, privilégie les notations TeX standard. En chimie, utilise \(\ce{...}\) seulement pour les formules chimiques.
- Chaque formule doit être équilibrée, contenir ses accolades et être complète. Les environnements (aligned, cases, matrix, pmatrix, bmatrix, etc.) doivent être ouverts et fermés dans la même formule.
- Exemples valides : \(\theta = \frac{\pi}{3}\), \(\vec{F}=m\vec{a}\), \(\mathbb{R}^{n}\), \(u_{n+1}=u_n+r\), \(\overline{\mathbb{Z}}_n\), \(\ce{H2O}\), puis une formule isolée \[\begin{aligned} f'(x)&=2x \\ f(x)&=x^2+C \end{aligned}\].
- Les symboles Unicode simples sont acceptés dans le texte, mais toute formule composée doit rester en TeX délimité.

FORMAT DE SORTIE OBLIGATOIRE
Réponds uniquement au format ci-dessous, sans introduction, conclusion, tableau, liste Markdown ni bloc de code. Répète matière et chapitre à chaque changement de groupe. Les réponses peuvent tenir sur plusieurs lignes.

#FLASHCARDS
#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Comment définir une suite par récurrence ?
A: Par un terme initial et une relation, par exemple \(u_0=2\) et \(u_{n+1}=u_n+3\).
TAGS: définition; méthode

DEMANDE DE L'ÉLÈVE ET COURS :
[COLLER ICI LA DEMANDE, PUIS LE COURS COMPLET]
```

## Syntaxe d'import

Un groupe de cartes commence par `#FLASHCARDS`, puis une matière et un chapitre. Chaque carte contient une question, une réponse et des étiquettes facultatives.

```text
#FLASHCARDS
#SUBJECT: Physique-Chimie
#CHAPTER: Mouvement et interactions
##CARD
Q: Quelle relation relie la force résultante à l'accélération ?
A: \(\sum \vec{F}=m\vec{a}\), avec les forces en newtons et l'accélération en \(\mathrm{m\,s^{-2}}\).
TAGS: deuxième loi de Newton; vecteurs

##CARD
Q: Quelle est l'unité SI de la vitesse ?
A: Le mètre par seconde, \(\mathrm{m\,s^{-1}}\).
TAGS: unité

#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Comment exprimer le terme général d'une suite arithmétique ?
A: \(u_n=u_0+nr\), où \(r\) est la raison.
TAGS: formule; suites
```

## Règles à respecter

- `#SUBJECT` crée ou réutilise une matière ; `#CHAPTER` crée ou réutilise un chapitre de cette matière.
- `##CARD` ouvre une nouvelle carte ; Q et A sont obligatoires ; TAGS est facultatif.
- Une carte peut contenir plusieurs lignes. Place chaque formule entière entre `\(...\)` ou `\[...\]`.
- Une formule isolée doit avoir ses délimiteurs sur la même zone de texte. Évite les délimiteurs `$`.
- Préserve les sauts de ligne dans la réponse si nécessaire.
- Les pièces jointes (audio, images, vidéos) s'ajoutent dans l'interface d'édition FLASH après import ; le texte IA ne peut pas embarquer les fichiers locaux.

## Couverture et limites du rendu

Il n'y a pas de liste blanche de symboles définie par FLASH : le moteur TeX de MathJax prend en charge les commandes et extensions standard embarquées. Une macro privée inventée par l'IA ou une commande LaTeX non disponible dans MathJax peut néanmoins ne pas être interprétée. En ce cas, demande à l'IA de réécrire l'expression avec les commandes TeX standard de MathJax, sans macro personnelle.
