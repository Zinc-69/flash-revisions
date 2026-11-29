# Format FLASH v5 — import de flashcards IA

Le format est conçu pour accepter des cours de Terminale en mathématiques et physique-chimie, avec plusieurs matières et chapitres. Les champs `Q` et `A` acceptent du texte sur plusieurs lignes et des expressions LaTeX.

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
Q: Exercice — Calculer \(u_1\) et \(u_2\).
A: \(u_1=5\), puis \(u_2=8\).
TAGS: exercice; suites

#SUBJECT: Physique-chimie
#CHAPTER: Ondes
##CARD
Q: Quelle relation relie la célérité, la longueur d'onde et la période ?
A: \(v=\frac{\lambda}{T}\).
TAGS: formule; unités
```

## Consignes pour l'IA

1. Colle le prompt FLASH v5 dans ton IA, puis ajoute ta demande et ton cours complet.
2. Tu peux demander de traiter tout le cours ou seulement une section précise. Les parties hors périmètre ne doivent pas devenir des cartes.
3. Tu peux demander une synthèse, des définitions, propriétés, théorèmes, méthodes, démonstrations, exercices du cours ou exercices d'application avec correction.
4. Demande à l'IA de respecter exactement les notations, conditions, unités et hypothèses du cours.
5. Pour les formules, utilise LaTeX entre `\( ... \)` en ligne ou `\[ ... \]` pour une formule isolée. FLASH affiche les principales commandes mathématiques via MathML natif du navigateur.
6. Répète `#SUBJECT` et `#CHAPTER` avant chaque groupe de cartes d'un nouveau chapitre ou d'une nouvelle matière.

## Notations prises en charge

Lettres grecques (`\alpha`, `\beta`, `\Delta`, `\lambda`, `\omega`), indices (`u_n`, `u_{n+1}`), puissances (`e^x`, `10^{-3}`), fractions (`\frac{a}{b}`), racines (`\sqrt{x}`), sommes (`\sum`), intégrales (`\int`), limites (`\lim`), ensembles (`\mathbb{R}`, `\in`, `\subset`), comparaisons (`\leq`, `\geq`, `\neq`), vecteurs (`\vec{F}`, `\overrightarrow{AB}`), flèches et fonctions usuelles. Le moteur intégré est un rendu MathML léger pour les notations courantes, pas un moteur LaTeX complet ; évite les environnements complexes `\begin{aligned}`. Le clavier manuel propose aussi des symboles Unicode adaptés au programme.

## Règles d'import

- Une carte commence par `##CARD`.
- Chaque carte doit avoir un champ `Q:` et un champ `A:`.
- `TAGS:` est facultatif.
- Les lignes suivantes sont ajoutées au champ Q ou A actuellement ouvert.
- Les cartes sont classées dans la matière et le chapitre indiqués par les dernières métadonnées.
- Les médias (photos, audio, vidéo) se joignent ensuite depuis l'éditeur manuel.
