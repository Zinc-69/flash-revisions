# Installer ou mettre à jour FLASH sur ton iPhone 13 Pro

L'application est une PWA : tu la publies gratuitement sur GitHub Pages depuis Windows 11, puis tu l'ajoutes à l'écran d'accueil depuis Safari. Aucun abonnement ni hébergement payant n'est nécessaire.

## A. Préparer les fichiers sur Windows 11

1. Télécharge `FLASH-iPhone-PWA-v2.zip`.
2. Dans l'Explorateur Windows, fais un clic droit sur le ZIP puis **Extraire tout…**.
3. Ouvre le dossier extrait. Tu dois voir `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` et le dossier `icons`.
4. Garde tous les fichiers ensemble et ne renomme rien.

**Tu utilises déjà FLASH 1.0 ?** Cette version conserve le nom de la base locale `flash-local-v1` pour retrouver tes cartes. Il faut impérativement utiliser le même dépôt GitHub Pages et la même adresse web. Ne désinstalle pas l'ancienne application et n'efface surtout pas les données du site dans Safari.

## B. Publier gratuitement avec GitHub Pages

Le site GitHub Pages sert uniquement les fichiers du programme. Le dépôt doit être public avec un compte GitHub gratuit ; le code est donc visible publiquement. Ne place jamais de cours, de sauvegardes ou de médias personnels dans ce dépôt.

### Première installation

1. Sur Windows, ouvre [github.com](https://github.com/) et connecte-toi ou crée un compte gratuit.
2. Clique sur **New repository**.
3. Saisis `flash-revisions` comme nom de dépôt.
4. Sélectionne **Public**, puis clique sur **Create repository**.
5. Dans le dépôt, clique sur **Add file → Upload files**.
6. Ouvre le dossier extrait et glisse **son contenu** dans GitHub : `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, `icons/`, les fichiers `.md`.
7. Clique sur **Commit changes**.
8. Ouvre **Settings → Pages**.
9. Sous **Build and deployment**, sélectionne **Deploy from a branch**.
10. Choisis la branche `main` et le dossier `/(root)`, puis clique sur **Save**.
11. L'adresse sera de la forme `https://TON-PSEUDO.github.io/flash-revisions/`.
12. Ouvre cette adresse sur ton PC pour vérifier qu'elle affiche FLASH.

### Mise à jour d'une installation FLASH 1.0

1. Ouvre **le dépôt GitHub déjà utilisé** pour FLASH.
2. Remplace les anciens fichiers du dépôt par tous les fichiers de cette archive. Les fichiers de l'application doivent rester à la racine du dépôt, avec `icons/` à côté de `index.html`.
3. Clique sur **Commit changes**.
4. Ne crée pas un nouveau dépôt et ne change pas l'adresse GitHub Pages.
5. Passe à la partie C pour charger la nouvelle version sur l'iPhone.

## C. Installer ou actualiser sur l'iPhone 13 Pro

1. Connecte l'iPhone à Internet.
2. **Pour une mise à jour :** ne supprime pas l'ancienne icône et n'efface pas les données du site dans Safari. Ouvre FLASH déjà installé, laisse la page charger, ferme complètement FLASH depuis le sélecteur d'apps, puis relance-le. Le cache du programme a changé de version (`flash-pwa-v2.0.0`) et sera remplacé ; la base de cartes garde le nom `flash-local-v1`.
3. **Pour une première installation uniquement :** ouvre Safari, saisis l'adresse GitHub Pages complète et attends que FLASH soit chargé.
4. Dans Safari, touche **Partager**, puis **Sur l'écran d'accueil** / **Ajouter à l'écran d'accueil**.
5. Active **Ouvrir comme app web** si l'option apparaît, puis touche **Ajouter**.
6. Une icône FLASH apparaît sur l'écran d'accueil. Ouvre-la.
7. Après une mise à jour, ouvre **Paramètres → Stockage sur cet iPhone**. Vérifie que le nombre de cartes correspond à tes données précédentes, puis exporte une nouvelle sauvegarde.

## D. Vérifier le mode hors ligne

1. Ouvre FLASH une première fois avec une connexion Internet.
2. Ferme l'application, active le mode Avion, puis relance FLASH depuis son icône.
3. Vérifie que l'interface s'ouvre. Tu peux aussi créer une carte de test, fermer et rouvrir FLASH pour vérifier sa conservation.
4. Désactive ensuite le mode Avion.

Si le premier test échoue, reconnecte l'iPhone, ouvre FLASH, recharge la page et refais le test.

## E. Créer et réviser

- **Créer** : saisis une matière et un chapitre, puis crée plusieurs cartes à la suite. Après chaque enregistrement, le formulaire se vide automatiquement en gardant la matière et le chapitre ; touche **Terminer** quand tu as fini.
- **Import texte / IA** : copie le prompt intégré, demande à une IA de transformer ton cours en FLASH v2, puis colle le résultat.
- **Bibliothèque** : les cartes sont regroupées automatiquement par matière et chapitre. Ouvre un chapitre pour modifier une carte ou lui ajouter des médias.
- **Réviser** : toutes les cartes dues, quel que soit leur chapitre, sont réunies dans la pile du jour.
- **Paramètres** : consulte les statistiques, vérifie le stockage local et exporte régulièrement une sauvegarde JSON.

Pour restaurer, ouvre **Paramètres → Importer une sauvegarde** et choisis le fichier JSON sauvegardé.

## F. Vérifier les données locales

Dans **Paramètres → Stockage sur cet iPhone**, FLASH affiche le nombre de cartes, le nombre et le poids des médias, une estimation de l'usage navigateur et l'état de la base IndexedDB. Le bouton **Vérifier le stockage** écrit une valeur temporaire dans la base locale, la relit, puis l'efface.

À chaque création manuelle, FLASH relit également la carte qui vient d'être écrite. Le message de réussite n'apparaît que si cette carte est retrouvée dans IndexedDB.

Les cartes et les médias sont stockés localement dans le stockage du navigateur sur l'iPhone. Le code de FLASH ne transmet rien à un serveur. iOS garde toutefois le contrôle du stockage du navigateur : effacer les données du site/Safari, changer l'adresse d'origine ou réinitialiser l'appareil peut effacer la base locale. La protection de stockage persistant dépend des fonctions prises en charge par le navigateur et n'est pas garantie sur toutes les versions d'iOS. **Fais régulièrement une sauvegarde JSON et conserve-la dans l'app Fichiers ou sur un autre support.**

## G. À savoir

- FLASH est une application web installable, pas une application native publiée sur l'App Store.
- Les données ne sont pas synchronisées automatiquement entre appareils.
- Les vidéos peuvent rendre les sauvegardes volumineuses.
- Chaque fichier importé est limité à 60 Mo.
- Pour une future mise à jour, conserve le même dépôt GitHub Pages, la même adresse web et la base locale. N'efface pas les données du site.
