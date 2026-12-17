# Nous deux — Évolution de l'accueil et des inspirations
**Additif de conception – 17 décembre 2026 – fr-CA**

## 1. Mandat pour Claude
Valérie développe Nous deux avec toi, Claude. L'application existe déjà sur GitHub Pages en HTML/CSS/JS statique, PWA, Firebase et Gemini. Inspecte d'abord le dépôt et l'état réellement implémenté; ne présume pas des noms de fichiers, champs, valeurs ou fonctionnalités. Cette note complète le cahier des charges et le kit v1.1; elle prime sur leurs décisions anciennes pour les points précisés ici. Elle ne remplace pas les banques de contenu et ne demande pas de refonte générale.

Objectif : rendre Nous deux naturellement utile au quotidien en mettant en avant une seule inspiration personnalisée, des partages spontanés simples et des nouveautés réellement reçues. L'application propose des occasions de connexion, elle ne mesure jamais la relation.

**Méthode de travail :** 1) inventaire du code existant et des parcours; 2) proposer un plan ciblé et identifier les dépendances manquantes; 3) implémenter par petits lots; 4) tester sur deux comptes et Android; 5) conserver les anciennes données. Ne pas créer de faux parcours, bouton mort, écriture fictive ou double logique. Ne pas modifier Firebase, Gemini ou les notifications si une modification n'est pas nécessaire. Ne jamais exposer de secret. Conserver le préfixe GitHub Pages dans les URLs et la stratégie du service worker existante.

## 2. Le nouvel accueil — Aujourd'hui

Ordre recommandé (mobile, du haut vers le bas) :
1. En-tête existant : nom « Nous deux », slogan « Cultiver ce qui nous unit », profil. Petite branche et arbre enlacé déjà approuvé.
2. Bonjour personnalisé et météo intérieure, compacte, avec illustration et libellé.
3. Si une nouvelle interaction réelle attend l'utilisateur (enveloppe reçue, réponse révélée, petit mot, etc.), afficher une carte compacte de nouveauté avec accès direct. Si aucune nouveauté, ne pas afficher de carte vide. Ne pas présenter une météo partagée ancienne comme actuelle.
4. **Une inspiration pour aujourd'hui** : la première grande carte lorsque rien de nouveau n'attend. Une seule idée, durée si pertinente, illustration selon la famille/action et texte concret.
5. **J'ai envie de te partager…** : une carte compacte, ouvre les 3 choix du §4. Pas trois grandes cartes sur l'accueil.
6. Intention au choix : Lui faire plaisir / Passer un moment / Mieux nous connaître / Notre histoire. Conserver les illustrations existantes de ces 4 cartes.
7. Navigation en bas : Aujourd'hui / Nos univers / Enveloppes / Histoire / Jardin, avec les cinq icônes du kit fourni précédemment. Conserver routes, libellés, accessibilité.

Si plusieurs nouveautés, présenter une seule carte prioritaire et accès aux autres, sans compteur culpabilisant. L'ordre doit rester stable; pas de carrousel automatique. Les détails du nouvel accueil sont des recommandations de conception, non une demande de modifier toutes les fonctionnalités à la fois.

### Une journée possible, pas une routine à compléter

| Moment | Intention | Où |
|---|---|---|
| Matin | Découvrir une petite inspiration | Aujourd'hui → Inspiration |
| Café / pause | Exprimer comment je me sens | Aujourd'hui → Ma météo |
| Travail | Raconter une fierté, une anecdote | Aujourd'hui → J'ai envie de te partager |
| Avant de rentrer | Partager météo et besoin du soir | Aujourd'hui → Ma météo |
| Je pense à l'autre | Trouver un petit geste qui lui fait plaisir | Aujourd'hui → Lui faire plaisir |
| Soirée | Choisir un moment selon le temps et l'énergie | Aujourd'hui → Passer un moment |
| Souper / moment tranquille | Découvrir nos réponses respectives | Enveloppes |
| Après un moment vécu | Conserver photo ou anecdote | Histoire → Petites histoires |
| Gratitude | Dire ce que j'apprécie | Aujourd'hui → Partage → Ce que j'aime de toi / Histoire |
| Tension | Réfléchir à mon vécu avec Gemini | Parlons / Se retrouver, si réellement disponible |
| Curiosité | Explorer les préférences et besoins partagés | Nos univers → Son univers |
| Prendre soin de moi | Nourrir mes propres besoins | Nos univers → Mon univers |
| Fin de semaine | Quiz / activités / découvertes | Nos univers / Inspirations |
| Nostalgie | Revisiter un souvenir | Histoire / Jardin |

Le succès ne se mesure pas au temps passé dans l'application. Certains jours on fait une seule chose; d'autres, rien.

## 3. Météo intérieure (remplace l'ancienne confusion météo = énergie)

Ne pas transformer les quatre niveaux d'énergie en météos. La météo est une métaphore choisie par la personne; l'énergie est un renseignement distinct, FACULTATIF. Ne pas inférer de diagnostic, d'émotion ou d'intention à partir d'une météo.

| Valeur proposée (ID à adapter au schéma) | Libellé | Évocations non imposées |
|---|---|---|
| sunny | Ensoleillé | joie, légèreté, enthousiasme |
| clearing | Éclaircies | beaux moments malgré des préoccupations |
| cloudy | Nuageux | fatigue, préoccupations, moral plus bas |
| fog | Brouillard | flou, difficulté à savoir ce que je ressens |
| rain | Pluie | sensibilité, tristesse, besoin de douceur |
| storm | Orage | frustration, colère, émotions intenses |
| wind | Vent | agitation, stress, pensées qui tourbillonnent |
| rainbow | Arc-en-ciel | apaisement, espoir, soulagement |
| starry | Ciel étoilé | calme, sérénité, introspection |

Interface : jusqu'à deux météos, par exemple « Ensoleillé + Vent », aucune obligatoire, choix effaçable. Au départ, quand aucune n'est sélectionnée, afficher la petite fenêtre ouverte sur un ciel neutre (asset séparé, voir guide visuel), texte « Ma météo intérieure », sous-titre « Comment je me sens? ». Pas d'émotion présumée. Sur accueil, afficher les 1–2 mini-illustrations et libellé réellement choisis, modifiables. Dans le sélecteur, grille 3×3, même poids visuel pour toutes. Pas de couleur vert/rouge de réussite/échec. Pas de sélection par défaut.

Options facultatives, accessibles sans formulaire imposant :
- Énergie : pleine, moyenne, douce, à plat (valeurs existantes à conserver).
- Besoin du moment (sélection libre ou courte liste) : calme, écoute / envie de jaser, soutien, tendresse, espace, légèreté / rire, silence côte à côte, autre.
- Petit mot pour toi : texte libre, p. ex. « Grosse journée, je gère le bain mais j'aurais besoin de 15 min après. » ou « Ça va bien, je prends le relais ce soir. » Ces exemples ne constituent pas des engagements assignés.
- Confidentialité : privé par défaut. Action de partage explicite, réversible pour l'information encore consultable. Indiquer clairement ce qui sera visible et à qui. Utiliser un horodatage. Afficher une météo partagée avec date/heure et gérer sa fraîcheur (proposition : après 24 h, ne plus l'utiliser comme contexte actuel, sans effacer les données ni présumer une nouvelle météo).
- Ne pas notifier l'autre d'un brouillon, d'une modification privée ou d'une valeur effacée. Notification de partage facultative selon préférences.

Migration : si une ancienne « météo » ne contient que le niveau d'énergie, préserver cette valeur comme énergie. Ne pas convertir automatiquement « moyenne » en Éclaircies ni « à plat » en Pluie. Laisser météo intérieure non sélectionnée jusqu'au choix réel. Ne pas rendre visible une donnée précédemment privée. Adapter schéma et projections serveurs comme nécessaire, vérifier couple actif / epoch, accès UID, révocation. Tester des comptes anciens et nouveaux.

## 4. Partage spontané ≠ enveloppe
L'enveloppe est une expérience de découverte mutuelle; le partage est une expression libre. La distinction repose sur l'intention, pas sur la technologie du message.

### Carte « J'ai envie de te partager… »
Texte court : « Un mot, une voix, une photo. Pour toi ou à partager. » (n'afficher les modes que s'ils fonctionnent réellement).

À l'ouverture, proposer trois entrées dans UN même flux de composition, pas trois nouveaux modules ou trois bases :

| Entrée | Intention | Exemple |
|---|---|---|
| Un morceau de ma journée | Raconter un vécu, une pensée, une fierté, une émotion, une petite victoire | « J'ai vécu un beau moment au travail. Je me suis sentie compétente. » |
| Quelque chose que j'aime de toi | Reconnaissance, gratitude, compliment, mot doux personnel | « J'ai aimé que tu parles de mon application à ton amie. Ça m'a fait sentir reconnue. » |
| Un moment à garder | Photo, anecdote, souvenir, phrase drôle | « Jules nous a fait rire au souper. J'aimerais garder ça. » |

Permettre « écrire librement » sans devoir classer exactement ni choisir un tag, et corriger la catégorie avant envoi. Les exemples illustrent l'intention; ne jamais préremplir de mots doux prétendument écrits par l'utilisateur. Tags facultatifs, si présents : fierté, joie, pensée, émotion, découverte, préoccupation, juste comme ça.

Conserver les modes déjà fonctionnels (texte, photo, message vocal si disponible), et préciser ce qui ne l'est pas encore. Un brouillon est privé. L'utilisateur choisit garder pour soi ou partager. Ne jamais envoyer une invitation/enveloppe à la place d'un partage ni demander de réponse obligatoire. Réactions discrètes facultatives, pas de pression de lecture ou de réponse. Aucun accusé de lecture intrusif. L'accès Histoire doit permettre de retrouver un partage effectivement archivé selon sa visibilité; une photo de l'autre exige son accord. Respect des règles existantes; voir §7.

### Enveloppes
Question commune, une réponse privée par partenaire; un dévoilement mutuel quand chacun a validé les conditions existantes, côté serveur, au sein de la liaison et de l'epoch actifs. L'inspiration peut proposer une enveloppe, mais ne peut ni la créer/en envoyer automatiquement en arrière-plan, ni répondre, ni révéler à la place des deux. Quand une enveloppe est acceptée volontairement, ouvrir le flux existant. Une invitation ne vaut pas consentement.

## 5. Inspirer, et non donner des tâches

Renommer « L'idée du jour » en **« Une inspiration pour aujourd'hui »**.
Les inspirations font découvrir les fonctionnalités existantes : elles ne sont pas uniquement des gestes d'amour, et ne constituent pas une nouvelle collection de tâches.

Sur une carte : courte invitation, durée uniquement si sensée, image adaptée, une famille éventuellement discrète (pas de codes de banque exposés). Exemples détaillés : voir 02-BANQUE-INSPIRATIONS.md. Une seule inspiration à la fois. Ne pas remplir le reste de l'écran avec un catalogue automatique.

### Actions
- **Ça me tente** : ouvre le parcours correspondant si l'idée est une enveloppe, un partage, un souvenir, une découverte, une réflexion ou une activité existante. Pour un geste/activité hors app, peut ouvrir le détail ou une invitation explicite, sans présumer que l'action est faite. Aucun marquage de réussite, aucune création de tâche ni score. Ce clic n'envoie rien automatiquement au partenaire.
- **Garder pour plus tard** : enregistre un marque-page, privé par défaut. Feedback simple : « Idée gardée » et possibilité de retirer. Sans délai, date butoir, streak, badge de pression, rappel automatique, liste de tâches ou compteur d'idées à compléter. Ne pas envoyer de notification au partenaire pour ce clic. Si liste partagée future, action explicite distincte.
- **Autre idée** : montre une autre inspiration éligible, conservant les contraintes de consentement, d'énergie et de contexte. Aucune obligation de motiver le changement.
- **Pas maintenant** : option discrète (p. ex. texte) lorsque nécessaire; ferme ou met en retrait la carte momentanément, sans pénalité ni relance. Accessible ultérieurement.

Créer ou réutiliser un accès **« Mes envies pour plus tard »** depuis les inspirations. Ne pas ajouter un 6e onglet. Contient les marque-pages : ouvrir, retirer, éventuellement proposer à l'autre de façon volontaire via un flux existant. Pas de notion « complété / non complété ». « Nos envies pour plus tard » pourra être le nom d'un recueil explicitement partagé ultérieurement; ne pas confondre privé et partagé. Ne pas dupliquer les contenus; stocker référence stable + version, propriétaire, date et état si nécessaire. Si contenu retiré, le signaler sobrement et permettre de retirer le marque-page.

### Types d'actions réutilisables
| Nature | Action/routing sémantique (adapter aux vraies routes) |
|---|---|
| Enveloppe | Ouvrir le flux des questions et proposer la question concernée |
| Gratitude | Ouvrir le composé partagé, préselection de catégorie gratitude, pas de message auto-rédigé |
| Partage personnel | Ouvrir le composé, catégorie vécu |
| Geste hors app | Afficher détail / invitation volontaire si pertinent |
| Souvenir/photo | Ouvrir la composition souvenir, demander accord photo si nécessaire |
| Activité | Afficher activité ou invitation optionnelle |
| Découverte | Ouvrir quiz, carte ou profil réellement partagé |
| Réflexion | Ouvrir réflexion privée ou présentation du besoin |
| Besoin | Ouvrir Mon univers ou la projection explicitement partagée de Son univers |
| Reconnexion / IA | Ouvrir Parlons si implémenté et autorisé, sinon proposer une réflexion non-IA disponible |
| Humour/mini-jeu | Flux existant ou suggestion autonome (ne pas annoncer de mini-jeu inexistant) |
| Rêve | Enveloppe, partage ou marque-page selon le contenu disponible |

## 6. Personnalisation — règles de sélection

La suggestion n'est pas un test à réussir; l'état du couple n'est jamais inféré. Commencer par un moteur déterministe simple fondé sur les banques déjà publiées et des étiquettes. Gemini OPTIONNEL dans un deuxième temps : sélection parmi IDs éligibles, pas rédaction de messages d'amour, pas besoin d'IA générative pour le tirage quotidien.

### Sources facultatives permises
- Ma météo, mon énergie et mon besoin explicitement sélectionnés par moi.
- Météo de l'autre seulement si effectivement partagée et encore fraîche.
- Préférences propres et projections explicitement partagées de l'autre.
- Les trois besoins sous-jacents propres / explicitement partagés, jamais les brouillons d'autrui. Pas de déduction des besoins à partir d'une conversation IA.
- Contexte choisi : temps, budget, lieu, enfants présents, accessibilité, fatigue, disponibilité.
- Marque-pages propres (possibilité de les faire redécouvrir), rotation des familles et historique de propositions local/privé minimal si nécessaire.
- Permissions et fonctionnalités réellement disponibles.

Ne jamais assimiler météo ou préférence à un consentement, une demande ou une obligation. Ne pas conseiller de toucher, parler d'un conflit, proposer une discussion profonde ou inviter au contact si le contexte ne s'y prête pas; en cas d'information manquante, garder un contenu neutre et volontaire. Pas de jugement sur l'état relationnel. Une journée « Orage » peut avoir des inspirations douces, prendre de l'espace ou s'autoréguler, sans imposer de réparation.

### Algorithme proposé
1. Charger banque publiée locale/versionnée; utiliser IDs existants des gestes G, cartes PAR/TEM/SOU/TEN/ATT/COM, enveloppes E, activités A, photos P, gratitudes GR, invitations INV, initiatives INI, réflexions REF et capsules CAP du kit v1.1. Vérifier les IDs réels avant mapping.
2. Filtrer dur : locale, publication, route disponible, sécurité/consentement, contexte/contraintes, préférences explicites de non-intérêt. Exclure suggestions incompatibles (p. ex. budget, enfants, toucher sans opt-in requis). Ne pas inventer de valeurs si elles manquent.
3. Pondérer les options restantes par diversité des 10 familles, adéquation au contexte déclaré, préférences partagées, besoins, nouvelles idées/rotation. Éviter les répétitions rapprochées, sans tracking intrusif. Ne pas hiérarchiser la valeur des personnes, des émotions ou des besoins.
4. Choisir une seule inspiration et conserver son ID dans l'état de la journée/session (stabilité), sauf choix Autre idée ou incompatibilité après actualisation d'un contexte. À défaut, suggestion neutre sans données personnelles; si aucune suggestion éligible, ne pas afficher de fausse action.
5. Si Gemini est utilisé : transmettre le minimum permis dans un environnement sécurisé, privilégier étiquettes/IDs au texte intime; validation serveur du retour par liste d'IDs éligibles. Refuser IDs inventés ou actions non disponibles et revenir au moteur local sans blocage. Ne pas transmettre de messages privés, brouillons, conversations IA, voix, ou identité de l'autre par défaut. Consentement et politique de données restent ceux du projet.
6. Retour d'usage : ne pas traiter « Ça me tente » comme action accomplie; « Autre idée » et « Pas maintenant » ne sont pas des indicateurs de qualité de relation. Éventuellement préférence explicite « moins de suggestions de ce type »; ne pas ajouter sans besoin.

### Exemples
- Valérie brouillard / énergie douce / besoin de calme; Seb ensoleillé / envie de partager / énergie bonne, si partage autorisé : « Se retrouver sans avoir à parler : propose un petit moment côte à côte après le coucher de Jules, sans attente. »
- Aucun contexte : « Pense à une petite chose que tu apprécies chez l'autre. » sans obliger à écrire.
- Enfant présent et 2 minutes : un petit geste de reconnaissance, pas une sortie longue.
- Besoin de reconnaissance partagé : une suggestion de remarque authentique. Pas de mot doux généré.
- Préférence de ne pas être touché : exclure les idées impliquant un contact, même si catégorie principale tendresse.

### Modèle de contenu indicatif (PAS un nouveau schéma imposé)
Un registre d'inspirations peut référencer les contenus existants :
ID stable, version, locale, famille, texte d'invitation, action sémantique, targetType + targetId si applicable, temps/énergie/contexte optionnels, tags et liens aux préférences/besoins, consentement, assetKey, état de publication. Si un ID existe dans une banque, ne pas recopier son texte dans une nouvelle banque; référencer et afficher la version active. Identifier les doublons sémantiques. Les 60 exemples livrés sont des propositions éditoriales à rapprocher des banques existantes avant import. Claude est responsable de l'adaptation technique/JSON, pas d'en inventer le statut published.

## 7. Nos univers, histoire, notifications — préserver les décisions

**Nos univers :** préférences évolutives et quiz; trois besoins sous-jacents par partenaire, en mots choisis personnellement; partage granulaire volontaire. Chaque besoin peut être nourri par soi-même, dans le couple, ou par d'autres sources (amis, occupations, famille, communauté, etc.). Idées possibles, jamais tâches attribuées, scores, évaluations de responsabilité. Les suggestions ne contraignent pas l'autre à satisfaire un besoin.

**Notre histoire :** coffret/ligne du temps filtrable, cohabitation des enveloppes révélées, invitations photo, souvenirs/anecdotes, gratitudes et mots personnels, éventuellement messages vocaux déjà supportés. Conserver l'archive cohérente et ne pas dupliquer les entrées lorsqu'un même partage s'affiche à plusieurs endroits. Un brouillon ou partage gardé pour soi n'entre pas dans la vue partagée; si une personne retire le partage, la projection partagée est révoquée selon les règles, sans promesse impossible d'effacer ce que l'autre a déjà lu/copié. Pour photos représentant l'autre, accord explicite. Visibilité et choix d'archivage explicites selon la fonctionnalité existante. Respecter la séparation privé/partagé et liaison active.

**Notifications Android/PWA :** priorité aux événements réellement partagés (enveloppe reçue, dévoilement, partage personnel, gratitude, invitation, météo partagée, souvenir). Si module FCM déjà en place, le conserver et relier les événements autorisés. Sinon différer à un lot séparé. Notifications facultatives, réglables, heures de tranquillité, mode discret neutre sans contenu intime sur écran verrouillé. Aucun rappel culpabilisant, aucune notification de brouillon, aucune notification automatique de marque-page, pas de « il n'a pas répondu ». Vérifier jeton par appareil, sécurité côté serveur, couple/epoch au moment d'envoyer, révocation et déconnexion. Ce document ne prétend pas que FCM/voix Live sont installés.

**Jardin :** métaphore visuelle et espace de mémoire; ne fane jamais. Aucun score d'activité ni arbre qui reflète l'intimité ou l'humeur réelle du couple. Variantes saisonnières uniquement calendaires, facultatives.

## 8. Plan de réalisation

### Lot A – petit changement visible et testable
- Ordre de l'accueil et carte de nouveauté conditionnelle, inspiration principale.
- Actions Ça me tente / Garder pour plus tard / Autre idée / Pas maintenant; marque-pages et accès privé minimal.
- Réutilisation des illustrations précédemment livrées, cinq icônes; conserver les couleurs et les composants actuels.
- Mettre en place les routes de l'inspiration vers les fonctionnalités réellement disponibles.

### Lot B – météo intérieure
- Séparer météo (9 symboles) et énergie, choix facultatifs, fenêtre neutre.
- Migration prudente de l'existant, confidentialité, partage, indicateur de fraîcheur; tests à deux.
- Les dessins sont dans la planche jointe et le guide visuel; optimiser chacun en WebP alpha. Ne pas substituer automatiquement l'ancienne énergie par ces icônes.

### Lot C – partages et contenu
- Composition réutilisant les trois catégories, accès depuis l'accueil et Histoire, archivage sans duplication.
- Audit des banques et mapping actions, rotation initiale. Importer en premier les contenus réellement utiles à la version actuelle. La banque de 60 exemples est un point de départ; objectif éditorial ~320 inspirations incluant réemploi des contenus existants.
- Tests avec Valérie et Seb; recueillir qualitativement ce qui aide réellement et ce qui encombre. Ajouter graduellement le reste.

### Lot D – plus tard, si le cœur fonctionne
- Suggestion Gemini affinée et sécurisée, IA vocale si choisie et vérifiée, notifications si non implémentées, nouvelles familles de contenu, partage optionnel de marque-pages, nouvelles illustrations.
- Pas de nouvelle fonctionnalité imposée pour que les précédentes fonctionnent.

## 9. Critères d'acceptation
- [ ] Sans nouveauté, la météo et l'inspiration sont immédiatement accessibles; avec une vraie nouveauté, la carte apparaît au-dessus, sans vide artificiel.
- [ ] Un utilisateur peut consulter l'accueil sans sélectionner de météo ou réaliser une action.
- [ ] Pas d'obligation de choisir la bonne catégorie d'un partage; écriture libre disponible.
- [ ] Jusqu'à 2 météos visibles; une personne peut retirer toutes les valeurs; énergie indépendante. Les anciennes valeurs d'énergie restent intactes; aucune conversion forcée.
- [ ] La météo privée ne se retrouve ni chez l'autre, ni dans les notifications, ni dans les suggestions de l'autre; projection uniquement lors d'une autorisation explicite.
- [ ] Choix « Ça me tente » ouvre une action pertinente et ne prétend pas à l'accomplissement. Une proposition interactive ne crée ni message ni enveloppe sans action explicite.
- [ ] Le marque-page est personnel, dédoublonné, consultable puis retirable; sa création ne notifie personne.
- [ ] Autre idée change la suggestion et respecte tous les filtres; Pas maintenant ne déclenche pas de relance.
- [ ] Les inspirations n'ouvrent pas un écran non implémenté. Mode neutre si aucune donnée; pas besoin de Gemini pour fonctionner.
- [ ] Le contenu d'une enveloppe reste privé jusqu'au dévoilement autorisé côté serveur; accès par couple et epoch validés.
- [ ] Les trois besoins sont choisis par chaque personne et peuvent être nourris aussi indépendamment du partenaire; aucune tâche assignée.
- [ ] Les cartes Histoire reflètent uniquement la visibilité autorisée, n'affichent pas les brouillons et ne dupliquent pas un même partage.
- [ ] Les notifications, si existantes, ne contiennent aucun contenu intime par défaut et n'émettent que selon les préférences et l'autorisation réelle.
- [ ] À 360, 390, 430 px sur Android/Chrome/PWA, textes lisibles et boutons accessibles; pas de débordement, images absentes = app utilisable; pas de 404; cache statique actualisé sans données privées.
- [ ] Toutes fonctionnalités/articles du cahier des charges hors périmètre sont préservés; pas de jardin qui fane, suivi de performance, streak, score, obligation de réponse ni mots d'amour écrits par IA.
- [ ] Faire valider le résultat sur les deux comptes avec des scénarios d'absence de données, de partage, d'annulation, de déconnexion et de réseau lent.

Le guide constitue un cahier de modifications, pas le code de l'application actuelle.
