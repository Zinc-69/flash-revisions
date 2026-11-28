# Installer FLASH gratuitement sur ton iPhone 13 Pro

Tu peux utiliser Windows 11 pour envoyer les fichiers sur un hébergement statique gratuit, puis Safari sur l'iPhone pour installer FLASH comme une application. Il n'y a rien à acheter et aucun abonnement à souscrire.

## Partie A — Préparer les fichiers sur Windows 11

1. Télécharge l'archive `FLASH-iPhone-PWA.zip`.
2. Dans l'Explorateur de fichiers, fais un clic droit sur l'archive puis **Extraire tout…**.
3. Ouvre le dossier extrait. Tu dois voir `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` et le dossier `icons`.
4. Ne modifie pas les noms de ces fichiers et conserve le dossier `icons`.

## Partie B — Publier gratuitement avec GitHub Pages

GitHub Pages héberge gratuitement les fichiers statiques de ce projet. Le dépôt utilisé pour le site doit être public avec un compte GitHub gratuit. Le code sera donc visible publiquement, mais tes cartes et médias ne seront jamais ajoutés à ce dépôt par FLASH.

1. Depuis Windows, ouvre `https://github.com/` et crée un compte gratuit ou connecte-toi.
2. Clique sur **New repository**.
3. Dans **Repository name**, saisis `flash-revisions` (ou un autre nom simple, mais garde-le ensuite).
4. Sélectionne **Public**. Ne coche pas l'ajout automatique d'un README : le projet en contient déjà un.
5. Clique sur **Create repository**.
6. Dans le dépôt vide, clique sur **Add file → Upload files**.
7. Depuis le dossier extrait sur Windows, sélectionne tous les fichiers et dossiers du projet : `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, `icons`, `README.md`, `FORMAT-FLASH.md` et `GUIDE-INSTALLATION.md`. Fais-les glisser dans la zone d'envoi GitHub. Il faut envoyer le contenu du dossier, pas le fichier ZIP lui-même.
8. En bas de la page, clique sur **Commit changes**.
9. Dans le dépôt, ouvre **Settings → Pages**.
10. Sous **Build and deployment**, sélectionne **Deploy from a branch**.
11. Choisis la branche **main**, puis le dossier **/(root)**, et clique sur **Save**.
12. Attends que GitHub publie le site. L'adresse sera de la forme : `https://TON-PSEUDO.github.io/flash-revisions/`.
13. Ouvre cette adresse sur ton PC pour vérifier qu'elle affiche bien la page FLASH.

Si ton nom d'utilisateur est `exemple` et que ton dépôt s'appelle `flash-revisions`, ton adresse sera `https://exemple.github.io/flash-revisions/`. Remplace `exemple` par ton propre pseudo.

## Partie C — Installer sur l'iPhone 13 Pro

1. Connecte l'iPhone à Internet.
2. Ouvre **Safari** (pas un navigateur intégré à une autre application).
3. Saisis l'adresse GitHub Pages complète de ton site, par exemple `https://TON-PSEUDO.github.io/flash-revisions/`.
4. Attends que l'écran d'accueil de FLASH soit entièrement chargé. Laisse la page ouverte quelques instants afin que le cache hors ligne puisse être préparé.
5. Dans Safari, ouvre le menu de la page puis **Partager**. Selon la disposition de Safari, le bouton Partager peut être directement visible ou se trouver dans le menu `…`.
6. Fais défiler les actions puis touche **Sur l'écran d'accueil** / **Ajouter à l'écran d'accueil**.
7. Active **Ouvrir comme app web** si l'option est proposée.
8. Touche **Ajouter**.
9. Une icône FLASH apparaît sur l'écran d'accueil. Ouvre-la : l'application doit se lancer dans sa propre fenêtre.

## Partie D — Vérifier le mode hors ligne

1. Ouvre FLASH une première fois depuis l'icône de l'écran d'accueil alors que l'iPhone est connecté à Internet.
2. Ferme FLASH, active le mode Avion, puis relance l'application depuis son icône.
3. Vérifie que l'interface s'ouvre. Tu peux aussi créer une carte de test, fermer et rouvrir l'application pour vérifier que la carte est toujours présente.
4. Désactive ensuite le mode Avion.

Si le premier test hors ligne échoue, reconnecte l'iPhone, ouvre FLASH depuis Safari, recharge la page, attends la fin du chargement, puis refais le test.

## Partie E — Utilisation et sauvegarde

- **Créer** : crée une matière, un chapitre et une pile, puis rédige une question et sa réponse.
- **Import texte / IA** : copie le prompt intégré, demande à une IA de transformer ton cours en FLASH v1, puis colle le résultat.
- **Bibliothèque** : ouvre une pile, modifie une carte ou ajoute une pièce jointe.
- **Réviser** : toutes les cartes dues de tous les dossiers sont réunies dans la pile globale.
- **Stats** : exporte une sauvegarde JSON régulièrement. Sur iPhone, conserve le fichier dans l'app **Fichiers** (par exemple « Sur mon iPhone » ou iCloud Drive).

Pour restaurer, ouvre **Stats → Importer une sauvegarde** et choisis le fichier JSON précédemment exporté.

## Partie F — Mettre à jour l'application

Quand tu reçois une nouvelle version du projet, envoie les nouveaux fichiers dans le même dépôt GitHub en remplaçant les anciens. Garde le même nom de dépôt et la même adresse web : le stockage local de FLASH est lié à cette adresse. Ferme puis rouvre l'application avec Internet pour récupérer les nouveaux fichiers.

## À savoir

- FLASH est une application web installable (PWA), pas une application native publiée sur l'App Store.
- Aucun serveur de cartes n'existe : les données restent sur cet iPhone et ne se synchronisent pas automatiquement.
- Si tu effaces les données de Safari, supprimes le stockage du site ou changes l'adresse du dépôt, tu peux perdre l'accès à la base locale. Fais des sauvegardes régulières.
- Les vidéos peuvent prendre beaucoup de place. Le navigateur et iOS imposent leurs propres limites de stockage, qui peuvent varier selon l'espace disponible.
- Le projet limite chaque fichier importé à 60 Mo pour éviter les fichiers trop lourds.
