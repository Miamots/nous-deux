export function renderJardin(container) {
  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Notre jardin</h1>
      <p class="greeting-date">Un espace calme pour visualiser vos projets, souvenirs et envies.</p>
    </div>
    <div class="card garden-placeholder">
      <h2 class="card-title">Le jardin commun</h2>
      <p class="card-text">Les illustrations aquarelle et plume seront intégrées dans <code>assets/images/</code>.</p>
    </div>
  `;
}
