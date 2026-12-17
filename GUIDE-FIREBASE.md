# Brancher la synchronisation et les notifications (v14)

L'appli reste publiée sur **GitHub Pages**. Firebase sert seulement à trois choses :
la connexion (Google), les données (Firestore) et les notifications (Cloud Messaging + une Cloud Function).

Compte environ 30 minutes la première fois.

---

## 1. Créer un projet Firebase dédié
1. https://console.firebase.google.com → **Ajouter un projet** → nom : `nous-deux`. Google Analytics : pas nécessaire.
2. En bas à gauche, **Passer au forfait Blaze** (paiement à l'usage).
   C'est obligatoire pour les Cloud Functions. Pour deux personnes, l'usage reste dans le quota gratuit ; ajoute quand même une **alerte budgétaire** (ex. 1 $) quand Google te le propose.
   Si tu as déjà un compte de facturation pour tes autres applis, choisis-le simplement.

## 2. Ajouter l'appli Web et copier la configuration
1. Page d'accueil du projet → icône **`</>`** (Web) → surnom `Nous deux` → **ne coche pas** Firebase Hosting → Enregistrer.
2. Firebase affiche un bloc `const firebaseConfig = { … }`. Copie les 6 valeurs dans **`js/firebase.js`** à la place des `VOTRE_…`.
   Ces valeurs ne sont pas secrètes : elles peuvent aller sur GitHub.

## 3. Activer la connexion Google
1. **Build → Authentication → Commencer** → onglet **Méthode de connexion** → **Google** → Activer → choisis ton courriel d'assistance → Enregistrer.
2. Onglet **Paramètres → Domaines autorisés → Ajouter un domaine** → `TON-NOM-GITHUB.github.io`
   (l'adresse de ton site, sans `https://` ni le nom du dépôt).

## 4. Créer la base Firestore
1. **Build → Firestore Database → Créer une base de données**.
2. Emplacement : **`northamerica-northeast1` (Montréal)**, comme `region:` en haut de `functions/index.js`. L'emplacement ne peut plus être changé ensuite.
3. Mode **production**. Les vraies règles seront publiées à l'étape 6.

## 5. Créer la clé des notifications
**⚙ Paramètres du projet → Cloud Messaging → Configuration Web → Certificats Web Push → Générer une paire de clés.**
Copie la longue clé publique dans `VAPID_KEY` de **`js/firebase.js`**.

## 6. Publier les règles et la fonction (une seule fois, depuis l'ordinateur)
Il faut Node.js 22 (https://nodejs.org). Dans un terminal, dans le dossier du projet :

```bash
npm install -g firebase-tools
firebase login
firebase use --add          # choisis le projet nous-deux, alias : default
cd functions && npm install && cd ..
firebase deploy --only firestore:rules,functions
```

- La première fois, Firebase propose d'activer quelques services Google Cloud (Eventarc, Cloud Run, Artifact Registry…) : accepte.
- Si le tout premier déploiement de la fonction échoue avec une erreur de permissions, attends 2-3 minutes et relance la même commande : c'est fréquent au premier essai.
- À la question sur une politique de nettoyage des images, réponds avec le nombre de jours proposé.

## 7. Mettre en ligne sur GitHub
Remplace les fichiers de ton dépôt par ceux de ce dossier, puis commit et push comme d'habitude.
Le fichier `.firebaserc` créé à l'étape 6 peut être commité aussi. `functions/node_modules` est ignoré.

## 8. Sur chacun des deux téléphones
1. **iPhone** : ouvre le site dans Safari → bouton **Partager → Sur l'écran d'accueil**, puis ouvre l'appli **depuis l'icône**. (Sans ça, iOS ne permet pas les notifications. iOS 16.4 ou plus récent.)
   **Android** : Chrome suffit ; « Installer l'appli » est recommandé.
2. Bouton rond en haut à droite → **Se connecter avec Google**.
3. **Toi** : **Créer un code d'invitation** → **Envoyer le code**.
   **Ton partenaire** : **J'ai un code** → saisit le code → **Rejoindre**. Les deux voient « Relié·e à … ♥ ».
4. Chacun : **Activer les notifications** → Autoriser.

## 9. Tester
- L'un ouvre sa météo, choisit un temps, coche **Partager ma météo avec mon partenaire** → Enregistrer.
  L'autre reçoit « … a partagé sa météo intérieure » et voit la météo sous la sienne dans Aujourd'hui.
- « Partager un moment » → **Partager avec mon partenaire** → l'autre est notifié·e, voit « Nouveau de … » sur l'accueil et le retrouve dans Notre histoire, avec ♡ et une réponse possible.

---

## Ce qui est partagé, et ce qui ne l'est pas
| Donnée | Où elle va | Qui la voit |
|---|---|---|
| Météo, partages, moments, mots doux **marqués « partager »** | `couples/{code}/feed` | Vous deux |
| Tout le reste (privé, réponses aux enveloppes, quiz, envies…) | `users/{ton id}/state` | Toi seul·e, sur tous tes appareils |
| Jetons de notification | `users/{ton id}/tokens` | Toi seul·e (et la fonction) |

Le texte n'apparaît jamais dans la notification (écran verrouillé) : seulement « Marc t'a partagé un petit morceau de sa journée ».
Une météo notifie au plus une fois toutes les 10 minutes, pour qu'on puisse tâtonner sans envoyer 5 notifications.

**À savoir** : en tant que propriétaire du projet Firebase, tu peux techniquement voir toutes les données dans la console, y compris celles marquées privées par ton partenaire. Les règles protègent l'appli, pas l'administratrice. Ça vaut la peine de le lui dire.

## Si quelque chose coince
| Symptôme | Solution |
|---|---|
| « Cette adresse n'est pas autorisée » à la connexion | Étape 3.2 : ajouter le domaine `….github.io`. |
| « Accès refusé » | Les règles ne sont pas publiées : `firebase deploy --only firestore:rules`. |
| Pas de notification sur iPhone | Appli ouverte depuis l'icône de l'écran d'accueil? Réglages → Notifications → Nous deux autorisées? Mode Concentration? |
| Pas de notification du tout | `firebase functions:log` pour voir si la fonction a tourné et à combien d'appareils elle a envoyé. |
| La connexion Google s'ouvre puis se referme sans rien faire | Réessaie une fois ; sinon connecte-toi dans Safari/Chrome, puis rouvre l'appli installée. |
| Clé d'API restreinte dans Google Cloud | Ajouter `https://….github.io/*` aux référents HTTP autorisés de la clé « Browser key ». |

## Pas encore fait (prochaines étapes possibles)
- Dévoiler les **enveloppes** à deux (chacun répond, les réponses s'ouvrent avec les deux accords).
- **Se délier** (quitter le couple) depuis l'appli. En attendant : supprimer le champ `coupleId` de `users/{id}` dans la console.
- Photos et voix (Firebase Storage).

---

# v15 : photos, vocaux, enveloppes à deux, invitations

## Une fois : activer Storage (photos et vocaux)
1. Console Firebase → **Build → Storage → Commencer**.
2. Emplacement : **`northamerica-northeast1` (Montréal)**, comme Firestore. Mode **production**.
3. Dans le terminal, dans le dossier `nous-deux` :
   ```
   firebase deploy --only firestore:rules,storage,functions
   ```
   (Si la commande demande de choisir un bucket Storage, prends celui proposé.)
4. Pousser les fichiers sur GitHub, comme d'habitude.

## Ce que fait la v15
| Quoi | Où |
|---|---|
| Nouveautés (6 types, toutes empilées, seulement de vraies interactions de l'autre) | Aujourd'hui, sous la météo |
| « Ça me tente » → choix de la suite (de vive voix, écrit, vocal, photo, enveloppe, invitation…) | Inspiration du jour |
| Titres propres et suites par inspiration | `data/realisations.json` (à valider) |
| Photo et vocal (3 min), combinables avec du texte, toujours partagés | J'ai envie de te partager… |
| Enveloppes à deux, dévoilement avec les deux accords | Enveloppes |
| Invitations « moment à deux » | « Ça me tente » → Inviter |

Sécurité : les réponses aux enveloppes ne sont lisibles que par leur auteur jusqu'au dévoilement (règle Firestore). Photos et vocaux : lisibles seulement par vous deux (règle Storage); l'appli garde un lien de lecture privé que seuls vous deux voyez.
