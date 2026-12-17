import { setSouvenirsCategory } from './souvenirs.js';
import { setUniversIntent } from './univers.js';
import { setMomentFilters } from './liens.js';

// Chaque élément du jardin mène à la fonctionnalité qu'il représente (aucune donnée propre au jardin).
const TARGETS = {
  'Enveloppes': ['enveloppes'],
  'Souvenirs': ['souvenirs', 'souvenirs'],
  'Moment calme': ['moments', null, () => setMomentFilters({ energy: 'F', time: null })],
  'Nos projets': ['souvenirs', 'reves'],
  'Gratitude': ['souvenirs', 'bocal'],
  'Pas à pas': ['accueil'],
  'Nos besoins': ['univers', null, () => setUniversIntent('besoins')],
  'Ce qui éclaire': ['univers', null, () => setUniversIntent('toi')],
  'Complicité': ['univers', null, () => setUniversIntent('nous')],
  'Nos rêves': ['souvenirs', 'reves']
};

export function renderJardin(container, { navigate } = {}) {
  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Notre jardin</h1>
      <p class="greeting-date">Représenter symboliquement notre histoire commune. Chacun a ses propres racines. Chacun continue à grandir. Et leurs branches se rejoignent sans qu’un arbre doive porter l’autre.</p>
    </div>

    <div class="card garden-placeholder">
      <img src="./assets/images/deux-arbres.webp" alt="Nos deux arbres entrelacés" class="hero-trees" />
      <h2 class="card-title">Le jardin commun</h2>
      <p class="card-text" style="margin-bottom:0;">Un espace calme pour visualiser vos repères, souvenirs et projets à deux.</p>
    </div>

    <div class="garden-grid">
      <button type="button" class="garden-tile" data-tile="Enveloppes">
        <img src="./assets/images/nav-enveloppes.webp" alt="Enveloppes" loading="lazy" />
        <div>Enveloppes</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Souvenirs">
        <img src="./assets/images/nav-polaroids.webp" alt="Souvenirs photo" loading="lazy" />
        <div>Souvenirs</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Moment calme">
        <img src="./assets/images/nav-banc.webp" alt="Banc de repos" loading="lazy" />
        <div>Moment calme</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Nos projets">
        <img src="./assets/images/nav-pont.webp" alt="Petit pont" loading="lazy" />
        <div>Nos projets</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Gratitude">
        <img src="./assets/images/nav-etang.webp" alt="Étang au nénuphar" loading="lazy" />
        <div>Gratitude</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Pas à pas">
        <img src="./assets/images/nav-sentier.webp" alt="Sentier fleuri" loading="lazy" />
        <div>Pas à pas</div>
      </button>
    </div>

    <div class="garden-grid">
      <button type="button" class="garden-tile" data-tile="Nos besoins">
        <img src="./assets/images/jardin-pousses.webp" alt="Jeunes pousses" loading="lazy" />
        <div>Nos besoins</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Ce qui éclaire">
        <img src="./assets/images/jardin-lanterne.webp" alt="Lanterne" loading="lazy" />
        <div>Ce qui éclaire</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Complicité">
        <img src="./assets/images/jardin-oiseaux.webp" alt="Oiseaux complices" loading="lazy" />
        <div>Complicité</div>
      </button>
      <button type="button" class="garden-tile" data-tile="Nos rêves">
        <img src="./assets/images/jardin-boussole.webp" alt="Boussole" loading="lazy" />
        <div>Nos rêves</div>
      </button>
    </div>
  `;

  container.querySelectorAll('[data-tile]').forEach((tile) => {
    tile.addEventListener('click', () => {
      const [tab, cat, before] = TARGETS[tile.dataset.tile] || ['accueil'];
      if (cat) setSouvenirsCategory(cat);
      before?.();
      navigate?.(tab);
    });
  });
}
