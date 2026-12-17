# Nous deux — Les cinq icônes du menu

Intégration graphique seulement. Les cinq dessins vectoriels ont été réalisés spécifiquement pour l'application, en traits olive (#58634E), légèrement irréguliers. Aucun besoin d'ajouter une bibliothèque. Le dossier PNG contient une alternative transparente (144 x 144 px), mais les SVG sont préférables : ultra-légers, nets à tous les agrandissements.

| Onglet actuel | SVG |
| --- | --- |
| Aujourd’hui | aujourdhui.svg |
| Nos univers | nos-univers.svg |
| Enveloppes | enveloppes.svg |
| Histoire | histoire.svg |
| Jardin | jardin.svg |

Copier le dossier icones-svg vers le dossier public existant, p. ex. assets/illustrations/menu/. Garder les destinations, la logique de navigation et les labels actuels. Ajouter un img alt="" aria-hidden="true" à l'intérieur de chaque onglet, au-dessus du texte. La syntaxe ci-dessous est indicative; s'adapter aux noms de classe et aux chemins du projet. Les liens d'image doivent être relatifs au site GitHub Pages (pas de /assets absolu si le site est sous un préfixe de dépôt).

```html
<img src="./assets/illustrations/menu/aujourdhui.svg"
     class="nav-icon" alt="" aria-hidden="true" width="30" height="30">
<span>Aujourd’hui</span>
```

```css
.nav-icon {
  display: block;
  width: 30px;
  height: 30px;
  flex: none;
  object-fit: contain;
}
```

Centrer dessins et libellés, en colonne, avec un petit gap de 3–4 px. Utiliser les états sélectionnés déjà existants; conserver le fond sauge actuel et le contraste lisible, sans nouveau code d'état. Préserver une cible tactile d'au moins 44 px. Sur les petits écrans, garder cinq onglets et éviter de couper les labels; vérifier l'agrandissement du texte. Respecter les safe areas Android/PWA et laisser assez de marge basse au contenu. Pas d'emoji de substitution ni de changement des fonctionnalités.

Si l'app utilise un service worker qui précache les assets, ajouter les nouveaux fichiers et actualiser la version de son cache statique selon les conventions actuelles. Ne pas modifier la logique de notifications ou Firebase.

L'aperçu est un exemple graphique, pas un nouvel écran à intégrer.
