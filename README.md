# Nous deux — version nettoyée

Application web (PWA) en HTML/CSS/JS, sans étape de compilation.

## Lancer en local
Les modules JS ne fonctionnent pas en double-cliquant sur `index.html` : il faut un petit serveur.

```
npx serve .
# ou
python3 -m http.server 8000
```
Puis ouvrir http://localhost:8000 (ou l'adresse affichée).

## Mettre en ligne (Firebase Hosting)
```
firebase deploy --only hosting
```
`firebase.json` règle déjà le cache : le code (HTML, JS, CSS, JSON) est toujours revérifié, les images sont gardées une semaine.

## Mises à jour rapides
- Modifiez un fichier, rechargez la page : la nouvelle version s'affiche tout de suite.
  Le service worker (`sw.js`) va chercher le code et les données **sur le réseau d'abord** ; le cache sert seulement hors connexion.
- Si l'appli est déjà ouverte au moment d'une mise en ligne, un bandeau « Une nouvelle version est prête — Mettre à jour » apparaît.
- Bouton rond en haut à droite → « Vérifier les mises à jour ».
- Vous avez changé une **image** en gardant le même nom ? Augmentez `VERSION` en haut de `sw.js` (ex. `2026-12-17.2`) pour vider le cache des images.

## Structure
```
index.html, manifest.json, sw.js   coquille de l'appli
css/                               styles
js/app.js                          navigation, mises à jour, panneau réglages
js/utils.js                        outils communs (échappement, stockage, messages)
js/accueil.js, univers.js, quiz.js, enveloppes.js, souvenirs.js, gratitude.js, jardin.js
data/*.json                        contenus (quiz, gestes, enveloppes, préférences, photos, activités)
assets/images/*.webp               illustrations optimisées (WebP)
assets/illustrations/accueil/      dessins de l'écran Aujourd'hui (arbre, brindille, météo, partage, oiseaux)
assets/illustrations/menu/         icônes au trait des 5 onglets (SVG)
assets/icons/                      icônes de l'appli (écran d'accueil du téléphone)
design/                            planches d'origine + INDICATIONS-POUR-CLAUDE.md (non publiés en ligne)
firestore.rules, storage.rules     sécurité : tout refusé par défaut
functions/                         squelette des Cloud Functions (à venir)
```

## Ajouter une image
1. Exportez-la en WebP (ou PNG) d'environ 240 × 240 px pour une icône, 720 px pour une grande illustration.
2. Déposez-la dans `assets/images/` et utilisez-la dans le JS : `./assets/images/mon-image.webp`.

## Données
En mode démo, tout ce que vous saisissez (météo, partages, réponses aux enveloppes, quiz, gratitudes) reste dans le navigateur de l'appareil. Le panneau réglages permet de tout effacer.
Pour brancher Firebase, renseignez vos clés dans `js/firebase.js`.

## Écran Aujourd'hui (v13)
Ordre : bonjour · Ma météo intérieure · Nouveauté (si elle existe) · Une inspiration pour aujourd'hui · J'ai envie de te partager… · Tes intentions.

- **Météo intérieure** : `WEATHER_OPTIONS` dans `js/accueil.js` (dessins dans `assets/illustrations/meteo/`). Jusqu'à 2, aucune obligatoire, « Tout effacer ». Sans choix : la fenêtre ouverte (`fenetre-ciel.webp`). Privée par défaut, heure du dernier enregistrement affichée. Pas de niveau d'énergie; une ancienne valeur d'énergie n'est jamais convertie en météo.
- **Nouveauté (mode démo)** : une enveloppe pas encore répondue, une par jour. Une fois ouverte, plus rien avant le lendemain.
- **Inspiration** : `data/inspirations.json` (60 idées, 10 familles, statut `validated` = validées dans la discussion) + les 80 petits gestes de `data/gestes.json`, réutilisés tels quels. Moteur dans `js/suggestions.js` : une idée par jour, diversité des familles, coup de pouce selon les besoins cochés, « Être seul(e) » écarte ce qui invite au contact. La météo n'influence pas le choix. Les idées qui demandent un partenaire relié (DECO03, BES01) sont écartées en mode démo.
  - *Ça me tente* ouvre la vraie fonction (`action` : `share:journee|aime|garder`, `reflection`, `meteo`, `univers[:besoins]`, `histoire:souvenirs`, `envelope:<ambiance>`). Pour une idée à vivre hors de l'appli (`offline`), un mot doux s'affiche : rien n'est coché ni envoyé.
  - *Garder pour plus tard* → **Mes envies pour plus tard** (privé, sur l'appareil, retirable).
  - *Autre idée* / *Pas maintenant* : aucune relance.
- **Partage** : un seul flux; Un morceau de ma journée / Quelque chose que j'aime de toi / Un moment à garder / Écrire librement. Privé par défaut. Rangé à un seul endroit de Notre histoire (journée/libre → « J'ai envie de te partager… », j'aime de toi → bocal, moment à garder → « Nos petites histoires »).

Données gardées sur l'appareil (préfixe `nous_deux_`) : `meteo`, `inspiration_jour`, `inspirations_vues`, `envies`, `nouveaute_vue`, `daily_notes`, `gratitudes`, `stories`, `enveloppes_reponses`.

## Illustrations de l'accueil
- Météo intérieure : `WEATHER_OPTIONS` dans `js/accueil.js` liste les 9 météos (dessins dans `assets/illustrations/meteo/`). Elles n'influencent pas les idées proposées. L'heure du dernier enregistrement s'affiche à côté.
- Idée du jour : `IDEA_ART` dans `js/accueil.js` associe chaque famille d'idée à une image (purement décorative, n'influence pas le choix de l'idée).
- Mise en page : bloc « Accueil illustré » à la fin de `css/components.css` (taille de l'arbre, des grands dessins, de la météo).
- Une image introuvable est masquée automatiquement; le texte et les boutons restent utilisables.
