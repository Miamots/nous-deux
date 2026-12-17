export async function renderEnveloppes(container) {
  const res = await fetch('./data/enveloppes.json');
  const items = await res.json();

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Enveloppes à deux</h1>
      <p class="greeting-date">Aucune réponse n'est visible avant vos deux validations explicites.</p>
    </div>
    <div class="card card-terracotta card-with-img">
      <img src="./assets/images/nav-enveloppes.png" alt="Enveloppes fleuries" class="card-thumb" />
      <div>
        <div class="card-kicker">À deux</div>
        <p class="card-text" style="margin-bottom:0;">Chacun répond de son côté; les réponses se dévoilent ensemble seulement avec vos deux accords.</p>
      </div>
    </div>
    ${items.slice(0, 5).map((e) => `
      <div class="card card-terracotta">
        <div class="card-kicker">${e.id} • ${e.ambiance}</div>
        <h2 class="card-title">${e.text}</h2>
        <button class="btn">Répondre en privé</button>
      </div>
    `).join('')}
  `;
}
