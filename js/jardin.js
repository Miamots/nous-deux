export function renderJardin(container) {
  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Notre jardin</h1>
      <p class="greeting-date">Chacun a ses propres racines. Chacun continue à grandir. Et leurs branches se rejoignent sans qu’un arbre doive porter l’autre.</p>
    </div>

    <div class="card garden-placeholder">
      <img src="./assets/images/deux-arbres.png" alt="Nos deux arbres entrelacés" class="hero-trees" />
      <h2 class="card-title">Le jardin commun</h2>
      <p class="card-text" style="margin-bottom:0;">Un espace calme pour visualiser vos repères, souvenirs et projets à deux.</p>
    </div>

    <div class="garden-grid">
      <div class="garden-tile">
        <img src="./assets/images/nav-enveloppes.png" alt="Enveloppes" />
        <div>Enveloppes</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/nav-polaroids.png" alt="Souvenirs photo" />
        <div>Souvenirs</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/nav-banc.png" alt="Banc de repos" />
        <div>Moment calme</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/nav-pont.png" alt="Petit pont" />
        <div>Nos projets</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/nav-etang.png" alt="Étang au nénuphar" />
        <div>Gratitude</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/nav-sentier.png" alt="Sentier fleuri" />
        <div>Pas à pas</div>
      </div>
    </div>

    <div class="garden-grid">
      <div class="garden-tile">
        <img src="./assets/images/jardin-pousses.png" alt="Jeunes pousses" />
        <div>Nos besoins</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/jardin-lanterne.png" alt="Lanterne" />
        <div>Ce qui éclaire</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/jardin-oiseaux.png" alt="Oiseaux complices" />
        <div>Complicité</div>
      </div>
      <div class="garden-tile">
        <img src="./assets/images/jardin-boussole.png" alt="Boussole" />
        <div>Nos rêves</div>
      </div>
    </div>
  `;
}
