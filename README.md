# Nous deux — v19

Application web (PWA) en HTML/CSS/JS, sans étape de compilation.

## Lancer en local
Les modules JS ne fonctionnent pas en double-cliquant sur `index.html` : il faut un petit serveur.

```
npx serve .
# ou
python3 -m http.server 8000
```
Puis ouvrir http://localhost:8000 (ou l'adresse affichée).

## Mettre en ligne
Le site est publié par **GitHub Pages** (push sur le dépôt).
Firebase sert aux données, à la connexion et aux notifications : voir **GUIDE-FIREBASE.md**.
Après une modification des règles ou de la fonction : `firebase deploy --only firestore:rules,functions`.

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
js/app.js                          navigation, mises à jour, panneau réglages, rafraîchissement à l'arrivée de données
js/sync.js                         synchronisation Firebase (données perso + fil commun + notifications)
js/compte.js                       panneau Compte : connexion, code d'invitation, notifications
js/firebase.js                     clés du projet Firebase et clé Web Push
js/utils.js                        outils communs (échappement, stockage, messages)
js/accueil.js, univers.js, quiz.js, enveloppes.js, souvenirs.js, gratitude.js, jardin.js
js/decouvertes.js, journal.js      (v19) collection de quiz; Mon jardin intérieur
data/*.json                        contenus (quiz, gestes, enveloppes, préférences, photos, activités; v19 : decouvertes, journal-pistes, jardin-idees)
assets/images/*.webp               illustrations optimisées (WebP)
assets/illustrations/accueil/      dessins de l'écran Aujourd'hui (arbre, brindille, météo, partage, oiseaux)
assets/illustrations/menu/         icônes au trait des 5 onglets (SVG)
assets/icons/                      icônes de l'appli (écran d'accueil du téléphone)
design/                            planches d'origine + INDICATIONS-POUR-CLAUDE.md (non publiés en ligne)
firestore.rules                    sécurité : chacun ses données, fil commun pour les deux membres seulement
storage.rules                      tout refusé (photos et voix pas encore branchées)
functions/index.js                 notifyPartner : notification au partenaire à chaque partage
GUIDE-FIREBASE.md                  mise en route pas à pas
```

## Ajouter une image
1. Exportez-la en WebP (ou PNG) d'environ 240 × 240 px pour une icône, 720 px pour une grande illustration.
2. Déposez-la dans `assets/images/` et utilisez-la dans le JS : `./assets/images/mon-image.webp`.

## Données
En mode démo (clés Firebase absentes), tout reste dans le navigateur de l'appareil.

Avec Firebase (v14) :
- L'appli lit et écrit toujours dans `localStorage`; `js/sync.js` recopie chaque enregistrement (`saveJSON`) dans `users/{uid}/state/{clé}` et ramène ce qui arrive des autres appareils (le plus récent gagne; au premier branchement d'un appareil, les listes sont fusionnées).
- Ce qui est marqué « partager » (météo, partages, moments, mots doux) est publié dans `couples/{code}/feed`. Le partenaire peut y ajouter un cœur ou une réponse (champs `partnerHeart`, `partnerReply`), rien d'autre.
- L'écran se redessine quand des données arrivent, sauf pendant une saisie (il attend la fin).
- Le code d'invitation (8 caractères) est l'identifiant du couple; il ne sert qu'une fois.

## Écran Aujourd'hui (v13)
Ordre : bonjour · Ma météo intérieure · Nouveauté (si elle existe) · Une inspiration pour aujourd'hui · J'ai envie de te partager… · Tes intentions.

- **Météo intérieure** : `WEATHER_OPTIONS` dans `js/accueil.js` (dessins dans `assets/illustrations/meteo/`). Jusqu'à 2, aucune obligatoire, « Tout effacer ». Sans choix : la fenêtre ouverte (`fenetre-ciel.webp`). Privée par défaut, heure du dernier enregistrement affichée. Pas de niveau d'énergie; une ancienne valeur d'énergie n'est jamais convertie en météo.
- **Nouveauté (mode démo)** : une enveloppe pas encore répondue, une par jour. Une fois ouverte, plus rien avant le lendemain.
- **Inspiration** : `data/inspirations.json` (60 idées, 10 familles, statut `validated` = validées dans la discussion) + les 80 petits gestes de `data/gestes.json`, réutilisés tels quels. Moteur dans `js/suggestions.js` : une idée par jour, diversité des familles, coup de pouce selon les besoins cochés, « Être seul(e) » écarte ce qui invite au contact. La météo n'influence pas le choix. Les idées qui demandent un partenaire relié (DECO03, BES01) sont écartées en mode démo.
  - *Ça me tente* ouvre la vraie fonction (`action` : `share:journee|aime|garder`, `reflection`, `meteo`, `univers[:besoins]`, `histoire:souvenirs`, `envelope:<ambiance>`). Pour une idée à vivre hors de l'appli (`offline`), un mot doux s'affiche : rien n'est coché ni envoyé.
  - *Garder pour plus tard* → **Mes envies pour plus tard** (privé, sur l'appareil, retirable).
  - *Autre idée* / *Pas maintenant* : aucune relance.
- **Partage** : un seul flux; Un morceau de ma journée / Quelque chose que j'aime de toi / Un moment à garder / Écrire librement. Privé par défaut. Rangé à un seul endroit de Notre histoire (journée/libre → « J'ai envie de te partager… », j'aime de toi → bocal, moment à garder → « Nos petites histoires »).

Données gardées sur l'appareil (préfixe `nous_deux_`) : `meteo`, `inspiration_jour`, `inspirations_vues`, `envies`, `nouveaute_vue`, `partenaire_vu`, `daily_notes`, `gratitudes`, `stories`, `enveloppes_reponses`, et pour la synchronisation `_sync`, `_feed`, `_moi`, `_push`.

## Illustrations de l'accueil
- Météo intérieure : `WEATHER_OPTIONS` dans `js/accueil.js` liste les 9 météos (dessins dans `assets/illustrations/meteo/`). Elles n'influencent pas les idées proposées. L'heure du dernier enregistrement s'affiche à côté.
- Idée du jour : `IDEA_ART` dans `js/accueil.js` associe chaque famille d'idée à une image (purement décorative, n'influence pas le choix de l'idée).
- Mise en page : bloc « Accueil illustré » à la fin de `css/components.css` (taille de l'arbre, des grands dessins, de la météo).
- Une image introuvable est masquée automatiquement; le texte et les boutons restent utilisables.

## v15
- `js/nouveautes.js` : carte Nouveauté calculée uniquement depuis Firebase (invitation, enveloppe reçue, enveloppe dévoilée, mot doux, partage, météo). « Vu » gardé dans `nous_deux_vus` (privé, synchronisé). Sans partenaire relié : aucune nouveauté.
- Les enveloppes suggérées par l'appli sont dans les inspirations (`ENV:` dans `js/suggestions.js`), plus dans les nouveautés.
- `data/realisations.json` : titre propre, suites de « Ça me tente » (`modes`) et rangement (`kind`) pour chacune des 140 inspirations. Les textes d'origine ne changent pas.
- `js/media.js` : photo réduite à 1600 px, vocal de 3 min max; envoi dans Storage `couples/{code}/media/{auteur}/`.
- `js/enveloppes.js` : enveloppes à deux (`couples/{code}/envelopes/{id}` + `answers/{uid}`); sans partenaire relié, réponses privées comme avant.
- Invitations : `couples/{code}/invites/{id}`, réponse « Avec plaisir » / « Une autre fois ».
- Fonctions : `notifyPartner`, `notifyEnvelope`, `notifyInvite`.
- Relecture des 140 inspirations (17 déc.) intégrée dans `data/realisations.json` : titres finaux, suites (`modes`), classement (`kind`, `libre` = Écrire librement), question d'enveloppe propre à l'inspiration (`envelopeText`), notes de vigilance (`note`).
  - Les 10 textes révisés (`proposedText`) sont validés et affichés (`USE_PROPOSED_TEXTS = true`, haut de `js/suggestions.js`).
  - Enveloppe depuis une inspiration : la question de l'inspiration elle-même (id `I-<inspiration>-…`), jamais une question tirée au hasard.
  - Masqué tant que Nos univers ne partage pas les besoins/préférences de l'autre : DECO03, BES01, et la suite « Nos univers » de BES03. Enveloppe masquée pour COMP05 et G076 (pas de jeu de devinettes).
  - « Par écrit » ouvre le partage en privé : le partage reste un choix explicite.
  - Profil → case « Nous avons des enfants » (décochée par défaut, choix explicite) : sans elle, GRAT04, MOM05, HIST05, REVE05 ne sont pas proposées.

## Version de la première semaine (pilote Valérie et Seb)
Cette v15 est gelée pour la première semaine d'utilisation. Noter les irritants au fil des jours plutôt que de corriger en continu.

## v16 — Nos univers à deux (fait)
- Mes trois besoins : banque des 7 dimensions, les 3 exemples d'origine, ou écrits librement; modifiables et retirables (`nous_deux_essential_needs`, vide au départ).
- Ce qui me touche vraiment : jusqu'à 10 cartes parmi les 60 (`nous_deux_univers.cards`).
- Quiz : réponses privées; seules les familles principales peuvent être partagées.
- Partage élément par élément, privé par défaut → fil commun (`kind` : `need`, `pref`, `quiz`). L'autre voit « L'univers de [prénom] ».
- Nouveauté « [Prénom] t'a partagé un peu de son univers » + une notification au plus par 10 minutes.
- Suggestions : les familles et petits gestes liés à ce que l'autre a partagé ont environ 2 à 3 fois plus de chances (jamais d'après la météo; « Être seul(e) » reste prioritaire).
- DECO03 réapparaît quand l'autre a partagé des cartes ou ses familles du quiz; BES01 et la suite « Nos univers » de BES03, quand l'autre a partagé au moins un besoin.
- Le quiz n'est plus interrompu par une synchronisation (`data-no-refresh`).
- Créer un besoin : « Mon besoin » puis « En quelques mots » (obligatoire), écrits ou dictés (bouton Dicter, reconnaissance vocale du navigateur, `fr-CA`; masqué si non disponible). « Partir d'une dimension » et « Partir d'un exemple » sont des menus facultatifs, fermés par défaut; ils ne remplissent que ce qui est encore vide.

## Note de la phase précédente (réalisée en v16)
**Partager Nos univers entre les deux comptes.** C'est une idée fondatrice de l'appli : apprendre à mieux connaître l'autre et recevoir des suggestions personnalisées en conséquence. Aujourd'hui, les préférences et les trois besoins essentiels restent sur chaque compte; l'autre ne les voit pas.
À prévoir :
- partage volontaire, élément par élément, de ses préférences et besoins (privé par défaut, comme la météo);
- les inspirations masquées pour cette raison redeviennent disponibles : DECO03 (Une préférence à découvrir), BES01 (Ce qui compte pour toi), la suite « Nos univers » de BES03 (Son avis compte) — retirer `needsSharedUnivers` dans `data/realisations.json`;
- suggestions personnalisées selon ce que l'autre a choisi de partager (jamais déduites de sa météo);
- une préférence partagée ne vaut jamais accord ou consentement.

## v17 — Cohérence avant le pilote
Rôle de chaque section : **Nos univers** comprendre et découvrir · **Cultiver notre lien** (Aujourd'hui) trouver une occasion de connexion · **Enveloppes** découvrir nos réponses mutuelles · **Histoire** conserver nos moments précieux · **Jardin** représenter symboliquement notre histoire.

- Cultiver notre lien (Aujourd'hui) : « Une attention pour toi » → `#attentions` (80 petits gestes), « Passer un moment » → `#moments` (40 activités, filtres temps / énergie / contexte familial), « Mieux nous connaître » → Nos univers, « Notre histoire » → Histoire. `js/liens.js`, aucune donnée copiée.
- « Ça me tente » partout (attentions, moments, univers) réutilise le choix de suite de l'inspiration du jour (`tryIdea` dans `js/accueil.js`).
- Nos univers en trois espaces : Mon univers (besoins et pistes, langages de l'amour = quiz, cartes, découvertes personnelles, choix de partage) · L'univers de [prénom] (seulement ce qui est partagé, avec des pistes tirées de la banque de gestes) · Notre univers (points communs, différences sans jugement — seulement quand les deux ont partagé dans la même catégorie —, enveloppes ouvertes, pistes d'activités). Aucun score.
- Personnalisation (`partnerProfile` / `scoreForPartner` dans `js/suggestions.js`) : cartes, familles du quiz et besoins partagés, et « ce qui me ferait du bien » de la météo partagée (jamais l'émotion de la météo elle-même). « Être seul(e) » partagé : attentions discrètes d'abord, invitations atténuées. La raison est affichée (« Lié à ce qui touche… »).
- Activités : ajoutées au catalogue des idées (marque-pages, « Ça me tente ») mais jamais tirées comme inspiration du jour. Codes de la banque interprétés : énergie F/M/H = douce/moyenne/active; `childrenContext` E1 = possible avec les enfants autour.
- Histoire › Nos enveloppes : les enveloppes ouvertes ensemble (lien vers l'onglet Enveloppes pour relire).
- Jardin : chaque élément mène à la fonctionnalité qu'il représente (ex. Moment calme → Passer un moment, énergie douce).
- Photo et vocal avant d’être relié·e : possibles, gardés pour soi seulement (Storage `users/{uid}/media/`, règle propriétaire seulement). Une fois reliés : partagés, comme avant.
- Histoire › Invitations photo : chaque carte porte le dessin des photos; un toucher ouvre la galerie ou l'appareil photo et le partage, avec l'invitation en rappel (`sharePhotoFrom` dans `js/accueil.js`).
- Plus de case d'accord à cocher pour les photos (décision du 18 déc.).
- Inspiration du jour : « Ça me tente · Garder · Autre idée » sur une seule ligne.

## v18 — Petites inspirations prêtes à vivre
Source : dossier du 17 déc. 2026 (60 questions DEV01–DEV60, 20 jeux JEU01–JEU20), intégré à la demande de Valérie.
- `data/materiel.json` : registre en lecture seule (questions, jeux, correspondances par ID de contenu). Aucune donnée dupliquée dans les banques; aucun changement Firebase.
- Devinettes (A05, G076, COMP05, A30) : « Ça me tente » affiche une question et la consigne; « Une autre question » change seulement la question (rotation, pas de répétition immédiate); rien n'est envoyé ni enregistré. COMP05 et G076 gagnent la suite « Inviter ».
- Jeux directs (section 6 du dossier) : titre, durée, consignes, matériel et précision d'adaptation affichés. Variantes : repliées sous « Une autre façon de le vivre (facultatif) », jamais en remplacement.
- Exemples concrets (sections 7–8) pour A08, A10, A14, A19, A20, A27, A37, A38, G023, G064, G071, G074, G079, REVE04; G030 et G070 montrent de vraies activités de la banque.
- Invitation : la question ou les consignes choisies partent figées dans le champ `detail`; l'autre voit exactement la même chose.
- Garder pour plus tard : la question choisie est gardée avec le marque-page (`questionId`) et revient avec « Revoir ».
- Passer un moment / Une attention pour toi : repère « 🎲 … prête à vivre » sur les idées concernées.

## v19 — Quiz, Mon jardin intérieur, Jardin à quatre portes
Source : lot du 18 déc. 2026 (copié dans `design/lot-2026-12-18-quiz-journal-jardin/`). Détails, décisions et points à vérifier : **INTEGRATION-v19.md**.

- **Nos univers › Mon univers**, dans l'ordre : Mes trois besoins · Ce qui me fait du bien (cartes) · Mes découvertes (Explorer un quiz, découvertes confirmées, langages de l'amour) · Mon jardin intérieur · Confidentialité.
- **Découvertes** (`js/decouvertes.js`, `data/decouvertes.json`) : route `#quiz`, filtres Je me découvre / Je te découvre / Nous nous découvrons. 15 quiz UQ01–UQ15 (120 questions) + le quiz d'origine Q01–Q12, inchangé (`#quiz/Q`).
  - Jusqu'à 2 choix, « Ça dépend / Autre » (nuance facultative), « Passer », « Je ne sais pas encore » pour deviner. Options mélangées, ordre stable par tentative. Sortir/reprendre à tout moment.
  - Synthèse privée et qualitative : moins de 3 réponses → pistes sans classement; égalité de 3+ → « réponses nuancées ». Aucun pourcentage. « Est-ce que tu t'y reconnais? » → découverte gardée (privée), partageable ensuite dans Mon univers (fil commun, `kind: 'decouverte'`).
  - Quiz à deux : **de vive voix** (rien n'est enregistré) ou **chacun de notre côté** (`couples/{code}/quizzes`, révélation contrôlée par les règles). Ce second mode n'apparaît que si les règles sont déployées. Les nuances écrites ne quittent jamais l'appareil.
- **Mon jardin intérieur** (`js/journal.js`, `data/journal-pistes.json`) : route `#jardin-interieur`. Écrire librement (dictée du téléphone si disponible), 60 pistes (les pistes « Prendre du recul » seulement si ce thème est choisi), relire, chercher, modifier, supprimer, télécharger ses pages. Privé : `users/{uid}/state/journal` seulement. « J'aimerais partager quelque chose » ouvre un nouveau brouillon dans « J'ai envie de te partager… » avec le passage choisi; la page reste privée. Pas de porte IA tant que Gemini n'est pas branché.
- **Inspiration du jour** : environ 1 sur 10 est un quiz (IQ04, 05, 07, 08, 09; IQ10, 12, 13, 15 une fois reliés), jamais deux de suite, jamais un quiz déjà commencé. « Ça me tente » ouvre le quiz exact.
- **Jardin** (`js/jardin.js`, `data/jardin-idees.json`) : arbre + quatre portes. Une pause ensemble (JP01–12, Inviter) · Nos rêves et projets (JR01–12, Juste en jaser / Garder une envie) · Nos envies pour plus tard (ce qui a été explicitement proposé, `kind: 'envie'`; « Mes envies pour plus tard » si pas reliés) · Nos petits rituels (JT01–12). Les 10 anciens raccourcis sont retirés du Jardin; aucun contenu supprimé.
- Nouvelles clés privées (`nous_deux_`) : `journal`, `journal_brouillon`, `quiz_tentatives`, `decouvertes`, `jardin_pause`.
- **À déployer** : `firebase deploy --only firestore:rules,functions` (bloc `quizzes`, fonction `notifyQuiz`, notifications « envie » et « découverte »).
