# Format FLASH 6.2 — import de flashcards par Lilia / IA

Le format s'adresse aux cours de Terminale générale, notamment spécialité mathématiques, mathématiques expertes et physique-chimie. Les réponses Q/A acceptent plusieurs lignes et des expressions LaTeX structurées.

## Structure attendue

```text
#FLASHCARDS:4
#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Comment définir une suite par récurrence ?
A: Une suite peut être définie par \(u_0=2\) et \(u_{n+1}=u_n+3\).
TAGS: définition; méthode
##CARD
Q: Quelle est l'unité d'une accélération ?
A: \(\mathrm{m}\cdot\mathrm{s}^{-2}\), soit le mètre par seconde carrée.
TAGS: physique; unités
```

## Consignes pour Lilia

1. Respecte le périmètre demandé : cours complet ou parties expressément sélectionnées. Le reste du cours peut servir de contexte, mais ne doit pas produire de cartes hors sujet.
2. Produis selon la demande des synthèses, définitions, propriétés, théorèmes, méthodes, démonstrations, pièges, exercices du cours ou applications corrigées.
3. Conserve les notations, hypothèses, conditions, conventions, symboles, unités et noms de variables du document fourni.
4. Écris les formules dans le même langage LaTeX structuré que le clavier FLASH. Les indices/exposants ne doivent pas être remplacés par des caractères Unicode décoratifs.
5. Donne des cartes autonomes : une idée ou une étape de raisonnement principale par carte ; réponse compréhensible sans rouvrir le cours.
6. N'invente pas les informations absentes. Signale les ambiguïtés dans la carte si elles empêchent une réponse fiable.
7. Réponds uniquement au format FLASH, sans introduction, conclusion, tableau Markdown ni bloc de code autour des cartes.

## Notations éditables

| Opération | Syntaxe | Exemple |
|---|---|---|
| Indice | `_{...}` | `u_{n+1}`, `x_{i,j}` |
| Exposant | `^{...}` | `e^{x}`, `10^{-3}`, `x^{n+1}` |
| Indice et exposant | `_{...}^{...}` | `u_{n}^{2}` |
| Ensemble | `\mathbb{...}` | `\mathbb{R}`, `\mathbb{Z}`, `\mathbb{C}` |
| Barre | `\overline{...}` | `\overline{\mathbb{Z}}` |
| Barre et indice | `\overline{...}_{...}` | `\overline{\mathbb{Z}}_{n}` |
| Quotient | `\mathbb{Z}/n\mathbb{Z}` | `\mathbb{Z}/n\mathbb{Z}` |
| Conjugué / norme | `\bar{...}`, `\lVert ... \rVert` | `\bar{z}`, `\lVert u \rVert` |
| Vecteur | `\vec{...}`, `\overrightarrow{...}` | `\vec{F}`, `\overrightarrow{AB}` |
| Produit d'unités | `\cdot` | `\mathrm{m}\cdot\mathrm{s}^{-1}` |
| Fraction | `\frac{...}{...}` | `\frac{a}{b}` |
| Racine | `\sqrt{...}`, `\sqrt[n]{...}` | `\sqrt[3]{x}` |
| Somme / produit | `\sum`, `\prod` | `\sum_{k=0}^{n} u_k` |
| Limite / intégrale | `\lim`, `\int` | `\lim_{n\to\infty} u_n` |
| Dérivée | `\frac{d}{dx}` | `\frac{df}{dx}` |

## Exemples d'unités

- Vitesse : `\mathrm{m}\cdot\mathrm{s}^{-1}`
- Accélération : `\mathrm{m}\cdot\mathrm{s}^{-2}`
- Force : `\mathrm{kg}\cdot\mathrm{m}\cdot\mathrm{s}^{-2}`
- Masse volumique : `\mathrm{kg}\cdot\mathrm{m}^{-3}`
- Concentration molaire : `\mathrm{mol}\cdot\mathrm{L}^{-1}`
- Champ électrique : `\mathrm{V}\cdot\mathrm{m}^{-1}`
- Énergie par unité de temps : `\mathrm{J}\cdot\mathrm{s}^{-1}`

## Limites du rendu intégré

Le rendu de FLASH convertit les notations courantes en MathML avec un parseur local léger. Il prend en charge les principales structures de Terminale (indices, exposants, fractions, racines, ensembles, accents, vecteurs, sommes, produits, limites, intégrales, symboles et unités). Il ne s'agit pas d'un moteur LaTeX complet : les environnements `aligned`, `cases`, matrices/tableaux mathématiques et macros personnalisées peuvent ne pas être rendus comme attendu. Pour une expression complexe, privilégier plusieurs expressions courtes et structurées.

## Règles d'import

- Une carte commence par `##CARD`.
- Chaque carte contient `Q:` et `A:`.
- `TAGS:` est facultatif.
- Les lignes suivantes sont ajoutées au champ Q ou A actuellement ouvert.
- `#SUBJECT` et `#CHAPTER` classent les cartes ; répéter ces métadonnées à chaque changement de groupe.
- Joindre ensuite les médias depuis l'éditeur manuel si nécessaire.
