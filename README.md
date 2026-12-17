# Nous deux — Kit de départ V1 (HTML/CSS/JS modulaire + Firebase)

## Structure
- `index.html`, `manifest.json`, `sw.js` : coquille PWA statique.
- `css/` : palette parchemin/sauge/terracotta/ocre/ardoise et composants.
- `js/` : modules ES indépendants (`accueil.js`, `quiz.js`, `univers.js`, `suggestions.js`, `enveloppes.js`, `souvenirs.js`, `jardin.js`, `auth.js`, `firebase.js`).
- `data/` : fichiers JSON V1.1 prêts à être enrichis avec l'intégralité de vos 267 éléments.
- `assets/images/` : déposez ici vos planches et illustrations aquarelle/plume (arbres, objets du jardin, icônes des 6 familles).
- `firestore.rules`, `storage.rules`, `firebase.json`, `functions/` : socle de sécurité côté serveur (`deny-by-default`).

## Démarrer
1. Ouvrez le dossier avec un serveur local (ex. Live Server ou `npx serve .`).
2. Déposez vos images dans `assets/images/`.
3. Renseignez vos clés dans `js/firebase.js` lorsque votre projet Firebase dédié est prêt.
