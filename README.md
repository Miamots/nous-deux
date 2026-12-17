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
assets/icons/                      icônes de l'appli (écran d'accueil du téléphone)
design/                            planches d'origine (non publiées en ligne)
firestore.rules, storage.rules     sécurité : tout refusé par défaut
functions/                         squelette des Cloud Functions (à venir)
```

## Ajouter une image
1. Exportez-la en WebP (ou PNG) d'environ 240 × 240 px pour une icône, 720 px pour une grande illustration.
2. Déposez-la dans `assets/images/` et utilisez-la dans le JS : `./assets/images/mon-image.webp`.

## Données
En mode démo, tout ce que vous saisissez (météo, partages, réponses aux enveloppes, quiz, gratitudes) reste dans le navigateur de l'appareil. Le panneau réglages permet de tout effacer.
Pour brancher Firebase, renseignez vos clés dans `js/firebase.js`.
