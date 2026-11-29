# Format FLASH v6 — import de flashcards IA

Le format accepte les cours de Terminale générale, notamment spécialité mathématiques, mathématiques expertes et physique-chimie. Les champs `Q` et `A` acceptent plusieurs lignes et des expressions LaTeX.

## Structure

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

## Consignes impératives pour l'IA

1. Respecte le périmètre exact demandé : cours complet ou sous-partie ciblée. Le contexte hors périmètre peut aider à comprendre, mais ne doit pas générer de cartes non demandées.
2. Produis, selon la demande, des synthèses, définitions, propriétés, théorèmes, méthodes, démonstrations, pièges, exercices du cours ou exercices d'application corrigés.
3. Respecte exactement les notations, hypothèses, conditions, conventions, unités et symboles du document fourni.
4. Écris les formules en LaTeX, dans le même format que le clavier manuel FLASH. N'utilise pas des caractères Unicode décoratifs pour remplacer des indices ou exposants structurés.
5. Réponds uniquement au format FLASH, sans introduction ni bloc Markdown autour des cartes.

## Écriture scientifique : syntaxe à utiliser

| Besoin | Syntaxe | Exemple |
|---|---|---|
| Indice | `_{...}` | `u_{n+1}` |
| Exposant | `^{...}` | `e^{x}` |
| Puissance négative | `^{-1}`, `^{-2}`, etc. | `\mathrm{s}^{-2}` |
| Produit d'unités | `\cdot` | `\mathrm{m}\cdot\mathrm{s}^{-1}` |
| Ensemble | `\mathbb{...}` | `\mathbb{R}`, `\mathbb{Z}` |
| Barre / conjugué | `\overline{...}` ou `\bar{...}` | `\overline{\mathbb{Z}}` |
| Vecteur | `\vec{...}` ou `\overrightarrow{...}` | `\vec{F}`, `\overrightarrow{AB}` |
| Fraction | `\frac{...}{...}` | `\frac{a}{b}` |
| Racine | `\sqrt{...}` ou `\sqrt[n]{...}` | `\sqrt[3]{x}` |
| Somme / produit | `\sum`, `\prod` | `\sum_{k=0}^{n} u_k` |
| Limite / intégrale | `\lim`, `\int` | `\lim_{n\to\infty} u_n` |
| Dérivée | `\frac{d}{dx}` | `\frac{df}{dx}` |

### Unités et puissances

Écrire les unités avec `\mathrm{}` pour éviter qu'elles soient interprétées comme des variables :

- Vitesse : `\mathrm{m}\cdot\mathrm{s}^{-1}`
- Accélération : `\mathrm{m}\cdot\mathrm{s}^{-2}`
- Force : `\mathrm{kg}\cdot\mathrm{m}\cdot\mathrm{s}^{-2}`
- Concentration : `\mathrm{mol}\cdot\mathrm{L}^{-1}`
- Énergie par unité de temps : `\mathrm{J}\cdot\mathrm{s}^{-1}`

## Limite du rendu

FLASH utilise un parseur local léger qui convertit les notations prises en charge en MathML natif. Il gère les notations usuelles, indices, exposants, fractions, racines, accents, vecteurs, ensembles, sommes, produits, limites et unités, mais ne constitue pas un moteur LaTeX complet. Les environnements complexes (`aligned`, `cases`, tableaux mathématiques, macros personnelles) ne sont pas garantis.

## Règles d'import

- Une carte commence par `##CARD`.
- Chaque carte doit contenir `Q:` et `A:`.
- `TAGS:` est facultatif.
- Les lignes suivantes sont ajoutées au champ Q ou A actuellement ouvert.
- `#SUBJECT` et `#CHAPTER` classent les cartes ; répéter les métadonnées à chaque changement.
- Les médias se joignent ensuite depuis l'éditeur manuel.
