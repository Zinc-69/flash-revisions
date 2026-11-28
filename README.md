# FLASH — application de flashcards personnelle

FLASH est une PWA (application web installable) hors ligne, pensée pour iPhone. Elle ne demande aucun compte dans l'application et ne possède aucun serveur de données.

## Contenu du projet

- `index.html` : structure de l'application.
- `styles.css` : interface sombre bleu nuit.
- `app.js` : bibliothèque, création de cartes, import texte, répétition espacée et sauvegardes.
- `manifest.webmanifest` : déclaration de l'application installable.
- `sw.js` : cache hors ligne (service worker).
- `icons/` : icônes pour l'écran d'accueil.
- `FORMAT-FLASH.md` : standard de texte à donner à une IA.
- `GUIDE-INSTALLATION.md` : installation gratuite depuis Windows 11 vers un iPhone.

## Fonctionnalités

- Pile globale des cartes dues, toutes matières et tous chapitres confondus.
- Organisation : matière → chapitre → pile.
- Répétition espacée inspirée de SM-2 : Encore, Difficile, Bien, Facile.
- Création manuelle et import de plusieurs cartes au format FLASH v1.
- Pièces jointes locales : images, audio et vidéo, côté question ou réponse.
- Liens HTTP/HTTPS dans les questions et les réponses.
- Bibliothèque, recherche, modification et suppression des cartes.
- Statistiques de base et sauvegarde/restauration JSON avec les médias.
- Interface responsive, thème sombre, utilisable hors ligne après chargement et installation.

## Confidentialité et fonctionnement

Les piles, cartes, résultats et pièces jointes sont enregistrés dans IndexedDB, dans le stockage du navigateur sur l'iPhone. Le code de cette application ne transmet aucune donnée à un serveur et n'intègre aucune publicité, aucun outil d'analyse ni aucune API d'IA.

L'hébergement statique sert uniquement les fichiers du programme. Avec GitHub Pages, le dépôt et le site sont publics : ne place jamais de cours personnel, de sauvegarde ou de média dans le dépôt. Tes données de révision ne sont pas dans GitHub ; elles restent dans le stockage local du navigateur.

L'IA est utilisée par copier-coller : l'application fournit un prompt et un format standard. Tu colles ton cours dans ton assistant IA, puis tu colles le résultat dans FLASH. Il n'y a pas d'appel automatique à une API, donc pas de clé ni de frais d'IA dans l'application.

## Important : sauvegardes

Les données ne sont pas synchronisées entre appareils. Depuis **Stats → Exporter ma sauvegarde**, exporte régulièrement le fichier JSON et conserve-le dans l'app Fichiers ou sur un autre support. Une sauvegarde peut être volumineuse si tes cartes contiennent des vidéos. Ne supprime pas les données de Safari associées au site sans avoir exporté une sauvegarde.

## Développement local sous Windows

Pour vérifier l'apparence sur le PC, ouvre PowerShell dans le dossier du projet et exécute :

```powershell
py -m http.server 8000
```

Puis ouvre `http://localhost:8000` dans le navigateur du PC.

Cette adresse locale sert seulement à la prévisualisation sur le PC. Pour installer le mode hors ligne sur l'iPhone, déploie le dossier sur une adresse HTTPS comme indiqué dans `GUIDE-INSTALLATION.md`.
