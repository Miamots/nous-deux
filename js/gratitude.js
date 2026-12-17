import { esc, loadJSON, saveJSON, todayFr } from './utils.js';
import { getPartner, partnerItems } from './sync.js';
import { unseenPartnerItems, markSeen, feedKey } from './nouveautes.js';
import { mediaHTML } from './media.js';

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
  return loadJSON(GRATITUDE_KEY, DEFAULT_NOTES);
}

export function saveGratitudes(list) {
  saveJSON(GRATITUDE_KEY, list);
}

let drawnNote = null;

/** Mots doux à piger : ceux de mon partenaire (écrits pour moi) et les miens. */
function jarPool() {
  const partner = getPartner();
  const fromPartner = partnerItems('gratitude').map((d) => ({ ...d, from: partner?.name }));
  return [...fromPartner, ...loadGratitudes()];
}

export function renderGratitude(container) {
  const notes = jarPool();
  // Les nouveaux mots doux de mon partenaire s'affichent d'abord, en entier, puis comptent comme lus.
  const fresh = unseenPartnerItems(['gratitude']);
  markSeen(Object.fromEntries(fresh.map((d) => [feedKey(d), d.ts || Date.now()])));
  const partnerName = getPartner()?.name || 'ton partenaire';
  if (!drawnNote && notes.length) {
    drawnNote = notes[Math.floor(Math.random() * notes.length)];
  }

  container.innerHTML = `
    <div class="jar-card">
      <div class="card-kicker">Ce que j'aime de toi</div>
      <h2 class="card-title">Le bocal de reconnaissances</h2>
      <p class="helper-note">Aucun compteur ni performance : seulement des mots doux à relire quand ça fait du bien.</p>
      ${fresh.length ? fresh.map((d) => `
        <div class="jar-note jar-note--new">
          <span class="jar-new">Nouveau</span>
          ${d.text ? `« ${esc(d.text)} »` : ''}
          ${mediaHTML(d, esc)}
          <span class="jar-from">— ${esc(partnerName)}</span>
        </div>`).join('') : drawnNote ? `<div class="jar-note">${drawnNote.text ? `« ${esc(drawnNote.text)} »` : ''}${mediaHTML(drawnNote, esc)}${drawnNote.from ? `<span class="jar-from">— ${esc(drawnNote.from)}</span>` : ''}</div>` : ''}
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
    const list = jarPool();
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
      date: todayFr(),
      shared
    };
    list.unshift(newNote);
    saveGratitudes(list);
    drawnNote = newNote;
    renderGratitude(container);
  });
}
