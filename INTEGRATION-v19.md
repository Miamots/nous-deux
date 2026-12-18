# Intégration v19 — lot du 18 décembre 2026
Quiz, Mon jardin intérieur, inspirations quiz, Jardin simplifié. Rapport demandé « avant publication ».

## 1. Ce qui existait et a été réutilisé (rien n'a été remplacé)
| Besoin du lot | Mécanisme existant réutilisé |
|---|---|
| Données privées par personne | `users/{uid}/state/{clé}` (règle : propriétaire seulement) via `saveJSON` → `sync.js` |
| Partage volontaire (découvertes, envies) | Fil commun `couples/{code}/feed` (`desiredFeed`, retrait = suppression du document) |
| Cœur / nuance sur une envie proposée | `partnerHeart`, `partnerReply` (règles existantes, inchangées) |
| Réponses cachées puis dévoilées | Protocole des enveloppes, recopié dans une collection à part `quizzes` (voir §4) |
| « Inviter » une pause | Invitations existantes (`sendInvite`, `openInvite`) |
| Partager un passage du journal | Le partage existant « J'ai envie de te partager… » (un seul flux) |
| Garder pour plus tard | `nous_deux_envies` (Mes envies pour plus tard), étendu aux envies écrites |
| Inspiration du jour | Moteur existant `pickInspiration` (aucune 2ᵉ carte) |

Le titre « Cultiver notre lien » de l'accueil n'est pas touché. « Tes intentions » n'est pas rétabli.

## 2. Identifiants
- **Aucun conflit** : UQ01–UQ15, IQ01–IQ15, J01–J60, JP01–12, JR01–12, JT01–12 n'existaient nulle part dans `data/` ni `js/`. IDs de questions : `UQ04-01`, etc. (identiques au Markdown).
- **Tags de quiz** : trois codes reprennent des lettres des familles existantes — `TEM` (UQ02, temps de réflexion), `ATT` (UQ05, attentions personnelles), `SOU` (UQ09, souplesse). Ils sont rangés **dans leur quiz** (`quiz.tags`) et ne sont jamais versés dans PAR/TEM/SOU/TEN/ATT/COM, ni dans les trois besoins, ni dans les suggestions.
- Quiz d'origine Q01–Q12 : `data/quiz.json` et `js/quiz.js` intacts; ses résultats ne sont ni promus ni republiés.
- Nouvelles clés locales (privées) : `nous_deux_journal`, `nous_deux_journal_brouillon`, `nous_deux_quiz_tentatives`, `nous_deux_decouvertes`, `nous_deux_jardin_pause`.
- Nouveaux `kind` du fil commun : `decouverte`, `envie`. Nouvelle collection : `couples/{code}/quizzes`.

## 3. Retraits (navigation seulement — aucune donnée supprimée)
Jardin : les 10 cartes deviennent 4 portes. Correspondance appliquée telle que proposée :
Enveloppes → onglet Enveloppes · Souvenirs → Histoire · Moment calme → **Une pause ensemble** · Nos projets + Nos rêves → **Nos rêves et projets** · Gratitude → Histoire · Pas à pas → retiré (le chemin sert aux envies) · Nos besoins → Nos univers · Ce qui éclaire → retiré (pistes privées dans Mon jardin intérieur; lanterne pour les rituels) · Complicité → Aujourd'hui › Passer un moment.
Un petit repli « Où retrouver le reste? » (texte seulement, sans liens) explique où sont les contenus. Toutes les images restent dans le dépôt. Histoire › Nos rêves garde sa carte et gagne un bouton vers le Jardin.
Nos univers : « Mes découvertes personnelles » devient « Pour aller plus loin » (mêmes boutons); « Mes cartes de préférences » devient « Ce qui me fait du bien » et passe avant les découvertes.

## 4. Sécurité et confidentialité
- **Journal** : seulement `users/{uid}/state/journal(_brouillon)`. Pas dans le fil, pas dans les nouveautés, pas de compteur, pas de notification, pas d'index. Reste au compte après une déliaison. Partager = nouvel objet distinct, texte choisi et prévisualisé.
- **Tentatives de quiz, notes, synthèses** : `users/{uid}/state/quiz_tentatives`. Seule une découverte confirmée **et** marquée partagée est publiée (pistes choisies + mots de la personne).
- **Quiz à deux** : `couples/{code}/quizzes/{id}` ne contient jamais de réponse; `answers/{uid}` est lisible par son auteur seul jusqu'à `revealed == true`, et la règle n'accepte ce passage que si les **deux membres actuels** ont `answered` et `ready` à vrai et ont chacun un document de réponse. Les nuances écrites ne sont jamais envoyées. Une personne peut retirer son accord ou sa réponse avant le dévoilement; une proposition non dévoilée peut être annulée.
- L'autre voit seulement l'état « a répondu / est prêt·e » (comme pour les enveloppes).
- Si les règles `quizzes` ne sont pas déployées, la lecture est refusée et le bouton « Chacun de notre côté » ne s'affiche pas (aucun faux bouton). « De vive voix » fonctionne toujours.
- Pas de photo ni de vocal dans le journal : les URL de téléchargement Storage actuelles sont des liens permanents; je ne les ai pas utilisées pour du contenu intime. La dictée (bouton 🎙️) utilise la reconnaissance vocale du téléphone, comme dans « Mes besoins »; le texte reste dans le journal.
- Pas d'IA : `assistant-ia.js` est un bouchon; la porte « Prendre du recul avec l'IA » est masquée.

## 5. À déployer
```
firebase deploy --only firestore:rules,functions
```
- `firestore.rules` : nouveau bloc `quizzes` (le reste est inchangé).
- `functions/index.js` : `notifyQuiz` (invitation à un quiz à deux, dévoilement), notification « envie proposée », `decouverte` ajouté aux notifications « univers » (une par 10 min). Les textes ne contiennent jamais de réponse ni de contenu du journal.
- Sans déploiement : l'appli fonctionne; seulement pas de quiz à deux asynchrone et pas de notification push pour ces nouveautés (la carte Nouveauté s'affiche quand même dans l'appli).

## 6. Non vérifié — à tester avant publication
- **Règles Firestore non exécutées** : l'émulateur n'a pas pu être téléchargé depuis mon environnement. À valider avec l'émulateur ou le simulateur de règles de la console.
- **Aucun test avec vos deux comptes réels.** Tests faits : navigateur Chrome sans tête, 360 / 390 / 430 px, mode démo, et un faux partenaire en mémoire pour les écrans « reliés » (proposition, réponse, dévoilement, envies, invitation, partage du journal). Aucun débordement horizontal, aucune erreur JavaScript.
- Fonctions Cloud non déployées ni testées.

### Liste de vérification à deux comptes (environnement de test)
1. A écrit une page de journal → B : rien dans Aujourd'hui, Histoire, Nos univers, aucune notification. Dans la console Firestore, B ne peut pas lire `users/A/state/journal` (essai direct refusé).
2. A partage un passage → B voit seulement ce passage dans Notre histoire. A retire le partage → disparaît chez B.
3. A termine UQ04, garde une découverte, la partage → B la voit dans L'univers de A; A la remet en privé → disparaît. Les réponses d'A ne sont jamais visibles.
4. A propose UQ10 « Je devine pour B » → B reçoit l'invitation. Avant que B accepte, essayer de lire `quizzes/{id}/answers/A` avec B : refusé. Les deux répondent et acceptent → côte à côte. Tester aussi : A retire son accord, A annule, B ne répond pas.
5. Déliaison / compte délié : plus d'accès aux `quizzes` du couple; le journal reste.
6. A propose une pause (Inviter) et un rituel (Proposer) → B voit l'envie dans Jardin › Nos envies pour plus tard, peut mettre un cœur ou une nuance.

## 7. Choix faits, ajustables après essai
- Fréquence des quiz dans l'inspiration : `QUIZ_SHARE = 0.12` dans `js/suggestions.js` (≈ 1 sur 10 mesuré).
- Quiz « intention explicite » (UQ01, 02, 03, 06, 11, 14) : jamais proposés en inspiration; toujours dans la collection.
- Pour « Je te découvre » à deux, la personne qui propose choisit « Je devine pour [prénom] » ou « [prénom] devine pour moi ».
- Le journal n'a pas de calendrier, de compteur ni d'heure affichée à l'autre; la date n'est visible que par soi.
- Une limite déjà présente dans la synchronisation : un appareil qui n'a jamais été synchronisé fusionne ses listes au lieu de les écraser; une page supprimée ailleurs pourrait revenir dans ce cas précis.

## 8. Sources éditoriales
Le Markdown fourni est copié dans `design/lot-2026-12-18-quiz-journal-jardin/` avec `build_data.py`, qui régénère les trois JSON (depuis ce dossier : `python3 build_data.py . ../../data`).
