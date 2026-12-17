# Nous deux — Accueil illustré
**Additif visuel • 17 décembre 2026 • fr-CA**

À Claude : l'application statique fonctionne déjà. Il s'agit d'une évolution graphique ciblée, pas d'une refonte ni d'une demande de réimplémenter le couple, Firebase ou Gemini. Inspecter le dépôt et ses chemins réels avant d'intervenir. Conserver tous les écrans, textes utiles, actions, règles et données existants. Aucun changement des préférences, du consentement ou du partage privé/public.

## Vision
Une page d'accueil chaleureuse à l'ouverture, comme un carnet de nature : aquarelle légère et colorée (sauge, bleu sarcelle, ocre, corail), traits noirs expressifs et irréguliers. Conserver les illustrations déjà présentes (bouquet, tasses, enveloppes, photos) et les couleurs, typographies et boutons du thème actuel. Les nouveaux dessins complètent la collection; ils ne la remplacent pas.

## Fichiers livrés
Copier le dossier `assets/illustrations/accueil/` vers le répertoire public approprié du dépôt. Les 8 WebP ont un canal alpha et sont optimisés pour le Web. Les PNG haute définition sont également fournis pour les réutilisations. Tous les noms sont en minuscules ASCII.

| Fichier WebP | Emplacement | Taille CSS indicative |
|---|---|---|
| arbres-accueil.webp | à droite du bonjour, symbole du couple | 120–160 px largeur |
| brindille.webp | à gauche du nom de l'app, facultatif si logo existant | 36–44 px |
| partage-lettre.webp | carte « J'ai envie de te partager… » | 88–120 px |
| meteo-pleine.webp | météo énergie pleine | 36–42 px |
| meteo-moyenne.webp | météo énergie moyenne | 36–42 px |
| meteo-douce.webp | météo énergie douce | 36–42 px |
| meteo-a-plat.webp | météo énergie à plat | 36–42 px |
| inspiration-ecoute.webp | idée d'écoute ou de conversation, ou illustration générique | 88–120 px |

Les images sont générées par IA et conservent la transparence et les marges d'origine. Ajuster leur taille à l'interface, sans les déformer, avec object-fit: contain. Si le dessin paraît petit dans son cadre, exploiter la marge transparente en ajustant la largeur du conteneur, sans couper les traits.

## Composition de l'écran Aujourd'hui

1. **En-tête** : garder Nous deux, le sous-titre et le bouton profil. Ajouter la brindille seulement si le logo existant est absent. Le titre reste du texte HTML et non une image.
2. **Bonjour** : conserver le prénom dynamique et la phrase actuelle. Disposer l'arbre à droite, dans la même section, sans bannière supplémentaire, au-dessus de la météo. À 360 px, réserver environ 34 % de largeur au dessin; le texte peut revenir sur plusieurs lignes. L'arbre ne représente ni l'état du couple ni l'activité passée. Il ne fane jamais. Aucun compteur. Variantes saisonnières possibles plus tard via le calendrier uniquement.
3. **Ma météo** : conserver le libellé, l'énergie, le statut privé/partagé et Modifier. Remplacer l'emoji d'énergie par le WebP correspondant à la valeur réellement sélectionnée. Ne pas déduire l'énergie du temps, du comportement, ni du partenaire. En absence de valeur, conserver le libellé neutre actuel et éventuellement l'icône météo existante. Aucun changement de logique.
4. **Partage personnel** : illustrer à droite de « J'ai envie de te partager… » avec partage-lettre. Le titre, le bouton et les options privées/partagées ne changent pas. Si besoin pour une carte compacte, on peut utiliser : « Un mot, une voix, une photo. Pour toi ou à partager. » (seulement si ces modes existent déjà).
5. **Idée du jour** : illustration à droite de l'idée, au-dessus des boutons. Sélectionner l'image d'après la catégorie ou le type du contenu déjà choisi; ne pas changer l'algorithme de suggestions ni afficher d'image qui implique une obligation. Conserver les tasses existantes pour le temps de qualité, le bouquet pour les attentions, les enveloppes pour les paroles et les photos pour les souvenirs. Les oiseaux conviennent à l'écoute et à la complicité. Utiliser les autres images existantes si elles correspondent (mains, banc, cadeau, etc.). L'image est purement décorative, ne doit jamais être une condition d'exécution de la suggestion. Si l'image n'existe pas, ne rien afficher.
6. **Nouveauté** : garder le fonctionnement existant. Réutiliser les enveloppes existantes ou les photos existantes selon l'événement. Ne pas afficher de carte vide si aucune nouveauté.
7. **Intentions** : garder les 4 cartes illustrées actuelles et leur grille 2×2. Ne pas remplacer leurs illustrations.
8. **Navigation** : garder Aujourd'hui, Nos univers, Enveloppes, Histoire, Jardin. Ajouter éventuellement devant/au-dessus de chaque label une petite icône de trait cohérente, via la bibliothèque déjà disponible (maison, pousse, enveloppe, livre, fleur). Pas de dépendance supplémentaire pour cela. Les labels restent visibles; pas de sixième onglet ajouté. Ne pas sacrifier les surfaces tactiles.

## Recommandations techniques (HTML/CSS/JS statique)
Adapter les noms de sélecteurs au projet existant. Exemple de CSS à intégrer, pas à coller en remplacement du style complet :

```css
.greeting-illustrated {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(92px, 34%);
  align-items: center;
  gap: 8px;
}
.home-tree { width: 100%; max-width: 160px; height: auto; object-fit: contain; }
.card-illustrated-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(76px, 30%);
  align-items: center;
  gap: 10px;
}
.card-art { width: 100%; max-width: 120px; height: auto; object-fit: contain; }
.weather-art { width: 40px; height: 40px; object-fit: contain; flex: 0 0 40px; }
@media (max-width: 350px) {
  .greeting-illustrated { grid-template-columns: minmax(0,1fr) 86px; }
  .card-illustrated-main { grid-template-columns: minmax(0,1fr) 68px; }
}
```

Mettre les boutons de l'idée et du partage sous la grille, en dehors de la colonne image. Ne pas utiliser de positionnement absolu sur le texte. Ne pas imposer de hauteur fixe ou un overflow hidden qui coupe le texte. Si zoom ou texte agrandi, autoriser le retour à la ligne, voire une seule colonne. Utiliser les classes déjà existantes et le thème. Pas de fond opaque sur les images. Donner `alt=""` aux illustrations purement décoratives; la météo est annoncée par son texte correspondant. Réserver l'espace de l'image avant chargement pour éviter les sauts. Ne pas charger les PNG maîtres dans le rendu quotidien.

Mapper les valeurs réelles de météo aux noms proposés, plutôt que de supposer le schéma Firestore. Ne pas ajouter de champ pour les illustrations si un simple mapping local suffit. Résoudre les chemins relatifs à la racine du site existant : sur GitHub Pages, tenir compte du préfixe du dépôt (éviter un chemin absolu `/assets/...` si le site vit dans un sous-répertoire). Vérifier que les fichiers WebP sont dans le dossier réellement publié et que la casse correspond.

Si le service worker met en cache les ressources statiques, actualiser sa version selon les conventions du projet; conserver son fonctionnement actuel, notamment les notifications si elles existent. Ne pas ajouter de donnée personnelle dans le cache des images. Éviter une nouvelle bibliothèque, un nouveau framework ou une modification des règles Firebase pour cette tâche. En cas d'image introuvable, cacher le dessin et laisser le contenu pleinement utilisable.

## Critères d'acceptation
- [ ] À 360, 390 et 430 px de largeur, arbre et bonjour lisibles, aucune barre de défilement horizontale.
- [ ] Météo : chacune des 4 valeurs sélectionnées a un dessin correspondant; libellé et statut privé/partagé inchangés.
- [ ] Les deux cartes principales conservent des boutons utilisables, sans texte sur les dessins ni débordement; la navigation n'est pas masquée.
- [ ] Les images d'inspiration varient avec l'idée réellement montrée (Autre idée); le clic Pas maintenant reste inchangé.
- [ ] Les anciennes illustrations des intentions sont préservées.
- [ ] L'accueil n'est pas artificiellement agrandi par une grande bannière; les actions prioritaires demeurent rapidement accessibles.
- [ ] Aucun changement de logique de données, consentement, suggestions, IA ou notifications.
- [ ] Vérification sur Android Chrome (et mode installé PWA si disponible), en zoom et réseau lent; aucune erreur 404 ni ressource cassée.
- [ ] Lorsque l'image ne charge pas, toutes les actions et textes restent fonctionnels.
- [ ] Le jardin et l'arbre ne deviennent jamais des indicateurs de performance du couple.

## Origine des assets
Générés avec ImageGen (outil intégré). Prompt de direction commun : illustration isolée sur fond alpha, carnet de voyage à l'encre noire, traits irréguliers spontanés, quelques hachures, lavis colorés transparents en sauge, sarcelle, ocre et corail; simplicité, lumière, pas de gravure dense, ni de texte ou interface. Référence : captures et arbre approuvés par Valérie. Les sujets et emplacements figurent dans le tableau des fichiers.
