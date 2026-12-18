# Nous deux — Nos univers, quiz, jardin intérieur et jardin commun
**Additif complet pour Claude — 18 décembre 2026 (fr-CA)**

## 1. Objectif et périmètre

Valérie et Sébastien ont commencé à utiliser l'application. Valérie aime les quiz et la découverte de l'autre; Sébastien apprécie un espace personnel où il peut déposer ce qu'il vit sans devoir le partager. Le jardin actuel contient dix cartes qui répètent parfois le menu ou les autres espaces. Ce lot répond à ces constats d'usage, et non à une refonte.

Conserver la version existante (application statique HTML/CSS/JS, PWA, Firebase, Gemini si configuré). Inspecter les fichiers, les routes et les données réelles avant d'intervenir. Les capacités du code déployé n'ont pas été vérifiées ici. Selon Valérie, le partage volontaire des besoins et préférences est maintenant fonctionnel : s'appuyer sur ce mécanisme, le vérifier avec les deux comptes et ne pas le remplacer.

Ce dossier complète les kits précédents; il ne les remplace pas. La banque contient 15 nouveaux quiz de 8 questions (120 questions, sans compter le quiz initial Q01–Q12), 60 pistes de journal et 36 pistes facultatives du Jardin commun. Les titres, questions et codes sont des propositions éditoriales à valider; Claude adaptera le JSON/format réellement utilisé. Ne pas créer de copies inutiles de contenus existants.

**Principes :** pas de devoirs, de séries, de scores de couple, de jardin qui fane, de relances culpabilisantes, ni d'amour écrit par IA. Toute participation et tout partage sont facultatifs. Aucune absence d'activité ne représente une mesure d'affection. Une préférence ne vaut jamais un consentement. Le journal n'est pas un journal quotidien obligatoire.

## 2. Structure des espaces

Navigation inférieure inchangée : Aujourd'hui / Nos univers / Enveloppes / Histoire / Jardin.

| Espace | Raison d'être |
|---|---|
| Aujourd'hui | Météo, nouveauté réellement reçue, inspiration et partage spontané |
| Nos univers | Me découvrir, apprendre sur l'autre, découvrir ensemble et réfléchir en privé |
| Enveloppes | Questions communes, réponses privées et dévoilement mutuel autorisé |
| Histoire | Souvenirs, photos autorisées, gratitudes et partages choisis |
| Jardin | Espace visuel calme, envies et rêves communs, petits rituels librement choisis |

Dans Nos univers :
- **Mon univers** : mes trois besoins, préférences, quiz « Je me découvre », Mon jardin intérieur (privé).
- **L'univers de [prénom]** : uniquement les besoins, préférences et découvertes que l'autre a explicitement publiés et pas révoqués; accès aux quiz « Je te découvre ».
- **Notre univers** : nos découvertes mutuelles réellement partagées (sans score), quiz « Nous nous découvrons ».
- Une collection de quiz accessible à partir de Nos univers avec trois filtres : « Je me découvre », « Je te découvre », « Nous nous découvrons ». Une carte = titre, courte description, durée indicative, possibilité de reprendre. Pas de bilan d'avancement global ni de compteur des quiz à faire.
- Les quiz existants / résultats / préférences restent intacts. Les anciens résultats ne sont ni promus ni rendus publics automatiquement.

### Exemple de l'écran Mon univers
1. Mes besoins essentiels
2. Ce qui me fait du bien / mes préférences
3. Mes découvertes — Explorer un quiz
4. Mon jardin intérieur — Un espace juste pour moi

La carte de journal peut également être un raccourci discret dans Nos univers; pas de nouvel onglet ni de doublon dans le jardin partagé.

## 3. Les quiz

### Trois modes, une logique réutilisable

**Je me découvre** : questionnaire individuel, résultat privé. Une personne peut confirmer une ou plusieurs découvertes dans ses propres mots, éventuellement les partager (granulairement) dans Nos univers. Répondre n'actualise pas automatiquement les préférences partagées.

**Je te découvre** : deux versions d'une même question : la personne concernée répond sur elle-même, puis l'autre répond « ce que j'imagine pour toi ». La réponse supposée n'est jamais une préférence réelle. Ne pas montrer la réponse personnelle de l'autre en cours de réponse, ne pas inviter à comparer sans son accord. Deux modes possibles :
- De vive voix : afficher la question, chacun devine et la personne concernée répond librement. Aucune réponse stockée ni score.
- Dans l'app, seulement si le protocole de révélation mutuelle est réellement implémenté et sécurisé : brouillons séparés par UID, cible et tentative; révélation côté serveur quand les conditions de la liaison et les deux consentements sont encore valides. Réutiliser la brique technique d'enveloppe si adaptée, sans transformer toutes les découvertes en enveloppes. Une invitation ne prouve pas que l'autre a répondu. Une personne peut passer une question ou retirer une réponse avant le dévoilement. Ne jamais donner accès à une réponse non autorisée. Si cette capacité n'existe pas, démarrer avec le mode de vive voix et ne pas afficher de faux bouton asynchrone.

**Nous nous découvrons** : question commune, chacun répond pour soi. Le but est de découvrir des nuances, pas de déterminer un pourcentage de compatibilité. De vive voix ou révélation mutuelle réelle, selon capacité. Les réponses ne valent pas accord à un futur projet ou geste. Après découverte, chacun peut choisir une petite piste à garder ou une enveloppe; jamais de tâche assignée.

Les trois modes peuvent réutiliser des quiz : un quiz « Mon quotidien idéal » peut être fait individuellement, ou proposé de vive voix en devinant une réponse, sans exposer un résultat privé. Les trois quiz dédiés à l'autre et les trois quiz communs sont livrés avec leurs formulations propres.

### UX et réponses
- 8 questions par nouveau quiz, environ 3–7 min; reprendre ou sortir à tout moment. Progression interne « Question 2 sur 8 » autorisée; aucun score ou progression de couple.
- 4 options d'exploration par question, jusqu'à deux réponses si cela correspond mieux à la personne; ne pas imposer deux. Toujours offrir « Ça dépend / Autre » avec nuance facultative, et « Passer ». Pas de bonne/mauvaise réponse. Mélanger les options en conservant leurs tags; ordre stable dans une tentative.
- Pour « Je te découvre », ajouter « Je ne sais pas encore » à la version supposée; ne pas forcer une prédiction. Les questions demandent une préférence actuelle, pas une connaissance parfaite.
- Afficher la synthèse quand la personne veut terminer, même si le quiz est incomplet; si moins de trois questions ont une réponse exploitable, afficher des pistes uniquement, sans classement.
- Les réponses, commentaires, brouillons et résultats demeurent privés par défaut. La confirmation d'une découverte est distincte de sa publication. Prévoir modification, retrait et possibilité de supprimer/retenter une tentative.
- Un quiz n'est pas un test psychométrique, un diagnostic (attachement, personnalité, TDAH, etc.) ni un avis clinique. Ces dimensions éditoriales sont exploratoires et évolutives.

### Synthèse individuelle
Pour les 9 nouveaux quiz de soi : les quatre tags de chaque quiz correspondent à quatre pistes de préférence, pas à des types de personnes. Une question peut contribuer au maximum une fois à chaque tag. Exclure Passer et les nuances sans choix codé; si 1–2 choix ont été sélectionnés, compter les tags réellement choisis. montrer des formulations qualitatives basées sur les thèmes sélectionnés, sans pourcentage ou faux seuil clinique. S'il y a égalité, ne pas inventer un premier rang. Afficher une ou deux pistes avec contexte, « Est-ce que tu t'y reconnais? », et la possibilité de corriger/ajouter ses propres mots. Personne ne devient une étiquette. Les notes libres ne sont pas scorées ni interprétées automatiquement.
Exemple : « Dans tes réponses, le calme et la liberté de choisir ressortent. Ça peut dépendre du moment. Qu'est-ce qui te ressemble aujourd'hui? » Puis choisir une préférence concrète existante ou formuler une découverte. Les tags de nouvelles familles ne doivent pas écraser PAR/TEM/SOU/TEN/ATT/COM ni les 3 besoins explicitement choisis. La suggestion peut utiliser uniquement les découvertes confirmées et réellement autorisées.

### Synthèse de découverte mutuelle
Afficher les deux réponses côte à côte après dévoilement autorisé, par question, ou laisser les personnes parler. Étiquettes : « Ce que j'imaginais », « Ce que tu as choisi », « Ce qu'on aimerait explorer ». On peut afficher les ressemblances et différences de manière descriptive, mais pas de nombre de bonnes réponses, note, classement, diagnostic ou « vous êtes incompatibles ». Ne pas mettre en évidence un décalage non consenti. Une nuance privée reste privée. Si l'autre retire un partage, ne plus l'utiliser dans les suggestions ou affichages futurs.

## 4. Quiz comme inspiration occasionnelle

Le moteur déjà développé peut proposer de temps en temps un quiz accessible. Réutiliser « Une inspiration pour aujourd'hui », sans ajouter une deuxième carte obligatoire. Nom du quiz + invitation concrète + durée réelle. Exemple : « Ce qui recharge mes batteries — 5 min. Découvre ce qui te fait le plus de bien quand ton énergie baisse. » Boutons Ça me tente / Garder pour plus tard / Autre idée / Pas maintenant.

- Proposition initiale ajustable : environ une inspiration quiz parmi 7–10 inspirations éligibles, sans calendrier rigide; aucune obligation ou rappel. Éviter deux quiz proposés successivement sauf demande explicite. Si aucune donnée ou aucun quiz éligible, proposition ordinaire.
- Équilibrer jeu léger, quiz individuel et découverte mutuelle; ne pas suggérer un questionnaire de conflits ou de proximité lors d'une tension présumée. Un quiz profond seulement sur intention explicite. Les quiz privés de soi peuvent être proposés quels que soient les résultats de l'autre; les quiz à deux seulement si la route et le contexte conviennent.
- Si l'utilisateur a déjà répondu à un quiz, éviter de le reproposer rapidement; une revisite explicitement choisie reste possible. Pas d'inférence à partir d'une absence de réponse.
- Le clic « Ça me tente » ouvre le quiz concret, pas la page d'accueil. Pas de notification partenaire tant que rien n'est envoyé. Marque-page privé par défaut, contenant l'ID du quiz. Une invitation peut être envoyée dans le flux voulu si ce flux existe.
- Les exemples de cartes d'inspiration sont inclus en fin du fichier 02-BANQUE-QUIZ.md.

## 5. Mon jardin intérieur — journal personnel

Un espace privé et facultatif, accessible depuis Mon univers. Il doit être utile sans accorder de partage ni appeler Gemini.

### Écran d'accueil
Titre « Mon jardin intérieur » + petit cadenas et « Un espace juste pour moi. »
Quatre portes:
1. Déposer ce que je vis — texte libre, vocal personnel si fonctionnel, photo facultative si la personne le souhaite; pas de champs obligatoires autre que du contenu réel.
2. Une piste de réflexion — une question de la banque 03, choisir une autre, écrire ou prendre un moment sans écrire.
3. Prendre du recul avec l'IA — route Parlons/Gemini privée si effectivement disponible; sinon masquer. Pas de génération d'un faux échange entre partenaires.
4. Relire mon cheminement — liste personnelle datée, recherche/filtre facultatif par thème; les tags sont optionnels. Pas de calendrier avec jours manqués, compteur ou pression.

À l'ouverture du composeur : « Qu'as-tu envie de déposer? » Texte libre / Enregistrer (si fonctionnel) / Ajouter une photo (si souhaité). Titre facultatif. Enregistrer dans mon jardin (privé). Retour avec possibilité de conserver ou supprimer un brouillon. Le mot « Privé » est visible; l'autre ne voit ni le contenu, ni l'existence, ni la date, ni le compteur de ces dépôts. Aucune notification au partenaire. L'utilisateur peut relire, modifier, supprimer, et exporter ses propres données si le mécanisme existe ou est ajouté volontairement par la suite.

### Partager une découverte (uniquement si la personne en a envie)
Depuis son propre dépôt, bouton séparé « J'aimerais partager quelque chose ». Ouvrir un nouveau brouillon de partage, vide ou avec un extrait activement choisi et prévisualisé par l'auteur. Ne jamais partager le journal entier, une conversation IA, une voix, une photo ou une synthèse automatiquement. L'auteur décide des mots et de la visibilité, confirme « Partager ». Le partage rejoint alors le flux existant; le dépôt original reste privé. Retirer le partage ne peut pas effacer ce qui a déjà été lu ou copié.

### IA personnelle – exigences fonctionnelles
Si Gemini est réellement disponible, proposer seulement avec consentement à chaque usage : « Réfléchir avec moi » et sélection explicite du texte à transmettre. Expliquer que le contenu sélectionné est traité par le fournisseur IA et ne promettre ni chiffrement de bout en bout ni absence de rétention sans vérification. Ne pas transmettre tout le journal, les entrées privées du partenaire, l'audio brut ou les données identifiantes inutiles par défaut. Le résultat reste privé. Aucune utilisation de ses conversations privées pour la personnalisation des suggestions de l'autre; seules des préférences confirmées et partagées le permettent. L'IA pose des questions, propose des pistes et aide à distinguer faits/interprétations/besoins; elle ne diagnostique personne, ne prétend pas connaître l'autre, n'arbitre pas ni ne rédige les mots d'amour à la place de la personne. En contexte de risque ou de violence, privilégier sécurité et soutien approprié, jamais confrontation forcée. Voir les instructions détaillées au fichier 03.

## 6. Confidentialité et modèle de données à adapter au dépôt

Exigences de conception; Claude vérifie les API, règles et configuration réellement déployées. Ne pas inventer de chemin ou écriture si un modèle existe déjà. Côté serveur et règles d'accès, les données privées (journal, pièces jointes, tentatives, réponses supposées, brouillons, notes et synthèses) appartiennent à l'UID auteur, pas au couple. Le couple actif/epoch sert au contrôle des objets réellement partagés. Un partenaire lié ne doit pas pouvoir lister, lire, modifier ou déduire la présence des objets privés de l'autre. Le journal reste dans l'espace personnel même en cas de déliaison. Ne pas ajouter les dépôts privés aux index, compteurs, historiques, activités récentes ou notifications partagées. Éviter de faire circuler des notes privées dans des logs, analyses ou messages push.

Modèle indicatif à adapter :
- private journal entries: owner UID, ID, timestamps, text/audio/photo refs facultatifs, prompt ID optionnel, tags optionnels; stockage protégé par UID, suppression des fichiers associés gérée de façon cohérente.
- quiz attempt: owner UID, quiz ID/version, réponses par question, notes, timestamps, synthèse confirmée facultative; défaut privé.
- découverte publiée: projection minimale de ce que l'auteur a choisi, visibility, UID propriétaire, couple ID + epoch actuels, date/version, révocable.
- découverte mutuelle: états privés par personne et projection révélée uniquement après contrôle serveur; pas de révélation en JS client seule.
- marque-pages privés et idées/rituels réellement partagés: ne pas confondre les deux, copie explicite dans l'espace commun et révocation possible selon règles existantes.
- Photos/audio : types, taille et durée selon capacités réelles; accès protégé, URLs et cache adaptés. Ne pas rendre un média intime public via un lien permanent non contrôlé. Pas de stockage de clé ou secret client. Test d'accès direct par un autre UID, utilisateur délié, requête non authentifiée et dépôt supprimé.

## 7. Jardin commun
Voir fichier 04 : réduire de dix cartes à quatre portes utiles + arbre signature, réutiliser les illustrations et les routes. Les anciens contenus ne sont jamais effacés par le retrait d'un raccourci. Les idées de rêve/rituels ne sont pas des objectifs à cocher.

## 8. Mise en œuvre progressive et critères

Lot 1 : réorganisation de Nos univers et Jardin; collection de quiz utilisant le moteur existant; lancer les premiers quiz individuels, garder les anciens résultats; journal texte privé, suggestions facultatives et relecture. Vérifier deux comptes.
Lot 2 : compléter 15 quiz et banques, quiz comme inspiration occasionnelle, journal vocal/photo si réellement fonctionnel.
Lot 3 : découvertes mutuelles asynchrones si brique serveur adaptée, partage choisi, idées et rituels communs si nécessaires; IA personnelle opt-in après validation des conditions de traitement. Ne pas bloquer les usages simples en attendant.

- [ ] Les 120 questions et résultats sont lisibles, passables, aucune réponse imposée.
- [ ] Quiz initial et préférences existantes restent intactes.
- [ ] Les résultats exploratoires ne diagnostiquent ni ne notent la relation; en dessous de 3 réponses pas de classement.
- [ ] Les réponses supposées sur l'autre ne deviennent jamais ses préférences.
- [ ] Le mode de comparaison n'affiche que les informations vraiment autorisées; aucune fuite avant révélation.
- [ ] Une inspiration quiz ouvre le quiz exact, reste occasionnelle et sans relance.
- [ ] Journal disponible sans IA, utilisable pour écrire librement, voir, modifier, supprimer; pas de champs quotidiens requis.
- [ ] Tests réels avec deux UID : aucun accès croisé aux dépôts/réponses privés, y compris après déconnexion/déliaison, aucune notification ni indice de présence.
- [ ] Partage volontaire d'un extrait du journal ne révèle pas l'original ni les autres entrées; preview et confirmation explicites.
- [ ] Aucune clé Gemini exposée, aucune transmission privée implicite; option IA masquée si non disponible.
- [ ] Jardin simplifié; aucun contenu supprimé, aucun duplicata de couche de données, aucun compteur, aucun rituel à terminer.
- [ ] Android 360–430 px, boutons fonctionnels, pas de retour imprévu à l'accueil, pas de vue fictive ou lien cassé; repli lisible si image absente.
