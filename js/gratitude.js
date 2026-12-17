const GRATITUDE_KEY = 'nous_deux_gratitudes';

const DEFAULT_NOTES = [
  {
    id: 'grat-demo-1',
    text: "J'ai aimé qu'on rie ensemble en préparant le souper. Ça m'a fait du bien de retrouver cette légèreté.",
    date: "Souvenir conservé",
    shared: true
  }
];

export function loadGratitudes() {
  try {
    const raw = localStorage.getItem(GRATITUDE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return DEFAULT_NOTES;
}

export function saveGratitudes(list) {
  try {
    localStorage.setItem(GRATITUDE_KEY, JSON.stringify(list));
  } catch {}
}

let drawnNote = null;

export function renderGratitude(container) {
  const notes = loadGratitudes();
  if (!drawnNote && notes.length) {
    drawnNote = notes[Math.floor(Math.random() * notes.length)];
  }

  container.innerHTML = `
    <div class="jar-card">
      <div class="card-kicker">Ce que j'aime de toi</div>
      <h2 class="card-title">Le bocal de reconnaissances</h2>
      <p class="helper-note">Aucun compteur ni performance : seulement des mots doux à relire quand ça fait du bien.</p>
      ${drawnNote ? `<div class="jar-note">« ${drawnNote.text} »</div>` : ''}
      <div class="btn-row" style="justify-content:center;">
        <button id="btn-draw-note" class="btn">Piger un mot doux</button>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title" style="font-size:1rem;">Déposer une gratitude dans le bocal</h3>
      <textarea id="grat-input" class="text-input" rows="2" placeholder="Un geste, une qualité, un petit merci..."></textarea>
      <label class="share-toggle">
        <input id="grat-share" type="checkbox" />
        <span>Partager dans notre histoire commune</span>
      </label>
      <div class="btn-row" style="margin-top:10px;">
        <button id="btn-add-grat" class="btn btn-primary">Déposer</button>
      </div>
    </div>
  `;

  container.querySelector('#btn-draw-note')?.addEventListener('click', () => {
    const list = loadGratitudes();
    if (list.length) {
      drawnNote = list[Math.floor(Math.random() * list.length)];
      renderGratitude(container);
    }
  });

  container.querySelector('#btn-add-grat')?.addEventListener('click', () => {
    const text = container.querySelector('#grat-input')?.value?.trim();
    if (!text) return;
    const shared = !!container.querySelector('#grat-share')?.checked;
    const list = loadGratitudes();
    const newNote = {
      id: 'grat-' + Date.now(),
      text,
      date: new Date().toLocaleDateString('fr-CA'),
      shared
    };
    list.unshift(newNote);
    saveGratitudes(list);
    drawnNote = newNote;
    renderGratitude(container);
  });
}
