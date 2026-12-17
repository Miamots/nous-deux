import { renderGratitude, loadGratitudes } from './gratitude.js';
import { esc, loadData, loadJSON, saveJSON, todayFr } from './utils.js';

const STORIES_KEY = 'nous_deux_stories';
const DAILY_NOTES_KEY = 'nous_deux_daily_notes';

const CATEGORIES = [
  { id: 'tous', label: 'Tout voir' },
  { id: 'mots', label: 'J’ai envie de te partager…' },
  { id: 'enveloppes', label: 'Nos enveloppes' },
  { id: 'souvenirs', label: 'Nos souvenirs' },
  { id: 'histoires', label: 'Nos petites histoires' },
  { id: 'bocal', label: 'Ce que j’aime de toi' },
  { id: 'voix', label: 'Nos voix' },
  { id: 'reves', label: 'Nos rêves' }
];

const loadStories = () => loadJSON(STORIES_KEY, []);
const saveStories = (list) => saveJSON(STORIES_KEY, list);
const loadDailyNotes = () => loadJSON(DAILY_NOTES_KEY, []);
const saveDailyNotes = (list) => saveJSON(DAILY_NOTES_KEY, list);

let activeCategory = 'tous';

export function setSouvenirsCategory(cat) {
  if (CATEGORIES.some((c) => c.id === cat)) activeCategory = cat;
}

export async function renderSouvenirs(container) {
  const photos = await loadData('photos');
  const stories = loadStories();
  const dailyNotes = loadDailyNotes();
  const gratitudes = loadGratitudes();

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Notre histoire</h1>
      <p class="greeting-date">Un coffret vivant pour garder vos partages, enveloppes, photos, anecdotes, mots doux et rêves.</p>
    </div>

    <div class="category-tabs" role="tablist">
      ${CATEGORIES.map((c) => `
        <button class="cat-tab ${activeCategory === c.id ? 'active' : ''}" data-cat="${c.id}">
          ${esc(c.label)}
        </button>
      `).join('')}
    </div>

    <div class="card card-with-img" style="padding:12px 16px;">
      <img src="./assets/images/nav-polaroids.webp" alt="Souvenirs photo" class="card-thumb" style="width:56px; height:56px;" />
      <p class="helper-note" style="margin-bottom:0;">Seuls les contenus volontairement partagés viennent alimenter votre histoire commune.</p>
    </div>
    <div id="histoire-body"></div>
  `;

  container.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      renderSouvenirs(container);
    });
  });

  const body = container.querySelector('#histoire-body');

  if (activeCategory === 'bocal') {
    renderGratitude(body);
    return;
  }

  let html = '';

  if (activeCategory === 'tous' || activeCategory === 'mots') {
    if (dailyNotes.length) {
      dailyNotes.forEach((n) => {
        html += `
          <div class="card card-ochre">
            <div class="memory-meta"><span>${esc(n.tag)} • ${n.shared ? 'Partagé' : 'Privé'}</span><span>${esc(n.date)}</span></div>
            <p class="card-text" style="margin-bottom:10px; white-space:pre-line;">${esc(n.text)}</p>
            ${n.reply ? `<p class="helper-note" style="color:var(--olive); font-style:italic; margin-bottom:8px;">« ${esc(n.reply)} »</p>` : ''}
            <div class="btn-row" style="align-items:center;">
              <button class="btn" data-heart="${n.id}" aria-pressed="${!!n.hearted}">
                ${n.hearted ? '♥' : '♡'}
              </button>
              ${!n.reply ? `
                <input class="text-input" data-reply-input="${n.id}" type="text" placeholder="Quelques mots spontanés (facultatif)" style="flex:1; margin-bottom:0; padding:6px 10px; font-size:0.8rem;" />
                <button class="btn" data-send-reply="${n.id}">Envoyer</button>
              ` : ''}
            </div>
          </div>
        `;
      });
    } else if (activeCategory === 'mots') {
      html += `
        <div class="card card-ochre">
          <div class="card-kicker">J’ai envie de te partager…</div>
          <p class="card-text" style="margin-bottom:0;">Les petits morceaux de votre univers déposés depuis l’écran <em>Aujourd’hui</em> apparaîtront ici.</p>
        </div>
      `;
    }
  }

  if (activeCategory === 'tous' || activeCategory === 'histoires') {
    html += `
      <div class="card card-sage">
        <div class="card-kicker">Nos petites histoires</div>
        <h2 class="card-title">Raconter un moment</h2>
        <textarea id="story-input" class="text-input" rows="2" placeholder="Une anecdote, un fou rire, un petit bonheur ordinaire..."></textarea>
        <label class="share-toggle">
          <input id="story-share" type="checkbox" />
          <span>Partager avec mon partenaire</span>
        </label>
        <button id="btn-save-story" class="btn btn-primary">Garder dans notre coffret</button>
      </div>
    `;
    stories.forEach((s) => {
      html += `
        <div class="card">
          <div class="memory-meta"><span>Un moment à garder${s.shared === undefined ? '' : s.shared ? ' • Partagé' : ' • Privé'}</span><span>${esc(s.date)}</span></div>
          <p class="card-text" style="margin-bottom:0; white-space:pre-line;">${esc(s.text)}</p>
        </div>
      `;
    });
  }

  if (activeCategory === 'tous' && gratitudes.length) {
    const sample = gratitudes[0];
    html += `
      <div class="card card-ochre">
        <div class="memory-meta"><span>Ce que j'aime de toi</span><span>${esc(sample.date)}</span></div>
        <p class="card-text" style="margin-bottom:0; font-style:italic;">« ${esc(sample.text)} »</p>
      </div>
    `;
  }

  if (activeCategory === 'enveloppes') {
    html += `
      <div class="card card-terracotta">
        <div class="card-kicker">Nos enveloppes</div>
        <p class="card-text" style="margin-bottom:0;">Les réponses que vous avez découvertes ensemble s'archiveront ici automatiquement.</p>
      </div>
    `;
  }

  if (activeCategory === 'voix') {
    html += `
      <div class="card">
        <div class="card-kicker">Nos voix</div>
        <p class="card-text" style="margin-bottom:0;">Vos messages vocaux et souvenirs racontés avec votre vraie voix (stockés de façon sécurisée avec Firebase Storage).</p>
      </div>
    `;
  }

  if (activeCategory === 'reves') {
    html += `
      <div class="card card-ochre">
        <div class="card-kicker">Nos rêves</div>
        <p class="card-text" style="margin-bottom:0;">Les expériences et les petites aventures que vous aimeriez vivre ensemble.</p>
      </div>
    `;
  }

  if (activeCategory === 'tous' || activeCategory === 'souvenirs') {
    html += `<h3 class="section-heading">Invitations photo</h3>`;
    html += photos.slice(0, 6).map((p) => `
      <div class="card">
        <div class="card-kicker">${esc(p.id)}${p.requiresPartnerConsent ? ' • Accord mutuel requis' : ''}</div>
        <p class="card-text" style="margin-bottom:0;">${esc(p.text)}</p>
      </div>
    `).join('');
  }

  body.innerHTML = html;

  body.querySelectorAll('[data-heart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.heart;
      const list = loadDailyNotes();
      const target = list.find((n) => n.id === id);
      if (target) {
        target.hearted = !target.hearted;
        saveDailyNotes(list);
        renderSouvenirs(container);
      }
    });
  });

  body.querySelectorAll('[data-send-reply]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.sendReply;
      const input = body.querySelector(`[data-reply-input="${CSS.escape(id)}"]`);
      const text = input?.value?.trim();
      if (!text) return;
      const list = loadDailyNotes();
      const target = list.find((n) => n.id === id);
      if (target) {
        target.reply = text;
        saveDailyNotes(list);
        renderSouvenirs(container);
      }
    });
  });

  body.querySelector('#btn-save-story')?.addEventListener('click', () => {
    const text = body.querySelector('#story-input')?.value?.trim();
    if (!text) return;
    const list = loadStories();
    list.unshift({
      id: 'story-' + Date.now(),
      text,
      date: todayFr(),
      shared: !!body.querySelector('#story-share')?.checked
    });
    saveStories(list);
    renderSouvenirs(container);
  });
}
