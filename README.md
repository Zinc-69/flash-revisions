# FLASH — application de flashcards personnelle (v2.0)

FLASH est une PWA hors ligne pour iPhone, sans compte dans l'application et sans serveur de données.

## Fonctionnalités

- Pile du jour unique qui regroupe toutes les cartes arrivées à échéance.
- Répétition espacée inspirée de SM-2 : Encore, Difficile, Bien et Facile.
- Organisation automatique par matière et chapitre ; plus aucun nom de pile à saisir.
- Fusion automatique des anciennes piles V1 portant la même matière et le même chapitre, en conservant les cartes.
- Création manuelle en série : après l'enregistrement d'une carte, le formulaire reste ouvert et vide pour la suivante ; le bouton **Terminer** clôt la session.
- Import de lots de cartes générés par IA avec le format texte FLASH v2.
- Médias locaux : images, audio et vidéo sur la question et la réponse.
- Liens web sur les deux faces des cartes.
- Bibliothèque avec recherche, modification et suppression.
- Statistiques dans les paramètres, retirées de la barre de navigation.
- Sauvegarde/restauration JSON incluant les médias.
- Vérification de lecture/écriture IndexedDB, nombre de cartes et taille des médias.
- Cache hors ligne avec version de cache renouvelée pour forcer le chargement du correctif.

## Stockage et confidentialité

Les cartes, la progression, les métadonnées et les fichiers média sont enregistrés dans **IndexedDB**, la base locale du navigateur utilisée par l'application sur l'iPhone. Le code de FLASH ne transmet aucune donnée à un serveur. L'hébergement statique sert uniquement le programme.

À chaque création manuelle, FLASH effectue une écriture dans IndexedDB, puis relit la carte par son identifiant avant d'afficher le message de réussite. Les paramètres proposent également un test d'écriture/lecture temporaire.

Sur iPhone, le stockage du navigateur reste soumis aux règles d'iOS. Effacer les données du site/Safari, changer l'adresse d'origine ou réinitialiser l'appareil peut effacer la base locale. La protection de stockage persistant dépend des fonctions prises en charge par le navigateur ; elle n'est pas garantie sur toutes les versions d'iOS. **Exporter régulièrement une sauvegarde JSON est indispensable.**

Les données ne sont pas synchronisées automatiquement entre appareils. Les vidéos peuvent rendre les sauvegardes volumineuses.

## Mise à jour depuis FLASH 1.0

Pour préserver les cartes déjà présentes sur l'iPhone :

1. Garde le même dépôt GitHub et surtout la même adresse GitHub Pages.
2. Remplace les anciens fichiers du dépôt par les fichiers FLASH 2.0.
3. N'efface pas les données de Safari et ne crée pas une nouvelle adresse d'application.
4. Ouvre l'application existante avec Internet, ferme-la complètement, puis relance-la. Le nouveau service worker possède un identifiant de cache différent ; la base IndexedDB conserve le même nom `flash-local-v1`.
5. Vérifie **Paramètres → Stockage sur cet iPhone** et exporte une sauvegarde.

La migration fusionne les anciens groupes qui avaient la même matière et le même chapitre. Les anciennes cartes et leurs données de révision restent conservées.

## Fichiers

- `index.html` : structure de l'application.
- `styles.css` : interface sombre bleu/noir.
- `app.js` : base locale, flashcards, création, import, répétition espacée et sauvegardes.
- `manifest.webmanifest` : déclaration PWA.
- `sw.js` : cache hors ligne versionné.
- `icons/` : icônes de l'application.
- `FORMAT-FLASH.md` : format d'import et prompt IA.
- `GUIDE-INSTALLATION.md` : publication gratuite et installation iPhone.
