import { renderGratitude, loadGratitudes } from './gratitude.js';
import { esc, loadData, loadJSON, saveJSON, todayFr } from './utils.js';
import { getPartner, partnerItems, myShared, reactToPartner, idTs, envelopeExchanges } from './sync.js';
import { focusEnvelope } from './enveloppes.js';
import { sharePhotoFrom } from './accueil.js';
import { markSeen, feedKey } from './nouveautes.js';
import { mediaHTML } from './media.js';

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
  const partner = getPartner();
  const pNotes = partnerItems('note');
  const pStories = partnerItems('story');
  const pGrats = partnerItems('gratitude');
  // Ce qui est réellement affiché dans cet onglet compte comme « vu » pour les nouveautés de l'accueil.
  const withMedia = (list, f) => list.filter((d) => d[f]);
  const shownNow = {
    tous: [...pNotes, ...pStories, ...pGrats.slice(0, 1)],
    mots: pNotes, histoires: pStories,
    souvenirs: withMedia([...pNotes, ...pStories, ...pGrats], 'photoUrl'),
    voix: withMedia([...pNotes, ...pStories, ...pGrats], 'audioUrl')
  }[activeCategory] || [];
  markSeen(Object.fromEntries(shownNow.map((d) => [feedKey(d), d.ts || Date.now()])));

  /** Réaction reçue sur l'un de MES partages. */
  const reactionHTML = (localId) => {
    const d = myShared(localId);
    if (!d || !partner || (!d.partnerHeart && !d.partnerReply)) return '';
    return `<p class="helper-note partner-reaction">${d.partnerHeart ? `♥ ${esc(partner.name)}` : esc(partner.name)}${d.partnerReply ? ` : « ${esc(d.partnerReply)} »` : ''}</p>`;
  };
  /** Cœur et réponse sur un partage de mon partenaire. */
  const reactControls = (d) => `
    ${d.partnerReply ? `<p class="helper-note" style="color:var(--olive); font-style:italic; margin-bottom:8px;">Ta réponse : « ${esc(d.partnerReply)} »</p>` : ''}
    <div class="btn-row" style="align-items:center;">
      <button class="btn" data-pheart="${esc(d.id)}" aria-pressed="${!!d.partnerHeart}" aria-label="Cœur">${d.partnerHeart ? '♥' : '♡'}</button>
      ${!d.partnerReply ? `
        <input class="text-input" data-preply-input="${esc(d.id)}" type="text" placeholder="Quelques mots spontanés (facultatif)" style="flex:1; margin-bottom:0; padding:6px 10px; font-size:0.8rem;" />
        <button class="btn" data-psend="${esc(d.id)}">Envoyer</button>
      ` : ''}
    </div>`;
  const fromLabel = () => `De ${esc(partner?.name || 'ton partenaire')}`;

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Notre histoire</h1>
      <p class="greeting-date">Conserver nos moments précieux : partages, enveloppes ouvertes, photos, anecdotes, mots doux et rêves.</p>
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
    const merged = [
      ...dailyNotes.map((n) => ({ mine: true, ts: idTs(n.id), n })),
      ...pNotes.map((d) => ({ mine: false, ts: d.ts || 0, d }))
    ].sort((a, b) => b.ts - a.ts);
    if (merged.length) {
      merged.forEach((e) => {
        if (e.mine) {
          const n = e.n;
          html += `
          <div class="card card-ochre">
            <div class="memory-meta"><span>${esc(n.tag)} • ${n.shared ? 'Partagé' : 'Privé'}</span><span>${esc(n.date)}</span></div>
            ${n.text ? `<p class="card-text" style="margin-bottom:${n.reply || n.photoUrl || n.audioUrl ? 10 : 0}px; white-space:pre-line;">${esc(n.text)}</p>` : ''}
            ${mediaHTML(n, esc)}
            ${n.reply ? `<p class="helper-note" style="color:var(--olive); font-style:italic; margin-bottom:0;">« ${esc(n.reply)} »</p>` : ''}
            ${n.shared ? reactionHTML(n.id) : ''}
          </div>`;
        } else {
          const d = e.d;
          html += `
          <div class="card card-sage from-partner">
            <div class="memory-meta"><span>${fromLabel()} • ${esc(d.tag || 'Un partage')}</span><span>${esc(d.date || '')}</span></div>
            ${d.text ? `<p class="card-text" style="margin-bottom:10px; white-space:pre-line;">${esc(d.text)}</p>` : ''}
            ${mediaHTML(d, esc)}
            ${reactControls(d)}
          </div>`;
        }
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
    [
      ...stories.map((st) => ({ mine: true, ts: idTs(st.id), st })),
      ...pStories.map((d) => ({ mine: false, ts: d.ts || 0, d }))
    ].sort((a, b) => b.ts - a.ts).forEach((e) => {
      if (e.mine) {
        const st = e.st;
        html += `
        <div class="card">
          <div class="memory-meta"><span>Un moment à garder${st.shared === undefined ? '' : st.shared ? ' • Partagé' : ' • Privé'}</span><span>${esc(st.date)}</span></div>
          ${st.text ? `<p class="card-text" style="margin-bottom:0; white-space:pre-line;">${esc(st.text)}</p>` : ''}
          ${mediaHTML(st, esc)}
          ${st.shared ? reactionHTML(st.id) : ''}
        </div>`;
      } else {
        const d = e.d;
        html += `
        <div class="card from-partner">
          <div class="memory-meta"><span>Un moment à garder • ${fromLabel()}</span><span>${esc(d.date || '')}</span></div>
          ${d.text ? `<p class="card-text" style="margin-bottom:10px; white-space:pre-line;">${esc(d.text)}</p>` : ''}
          ${mediaHTML(d, esc)}
          ${reactControls(d)}
        </div>`;
      }
    });
  }

  if (activeCategory === 'tous' && (pGrats.length || gratitudes.length)) {
    const sample = pGrats[0] || gratitudes[0];
    html += `
      <div class="card card-ochre">
        <div class="memory-meta"><span>Ce que j'aime de toi${pGrats[0] ? ` • ${fromLabel()}` : ''}</span><span>${esc(sample.date)}</span></div>
        <p class="card-text" style="margin-bottom:0; font-style:italic;">« ${esc(sample.text)} »</p>
      </div>
    `;
  }

  // Nos enveloppes : celles que vous avez ouvertes ensemble (lues depuis l'onglet Enveloppes, sans copie).
  const opened = envelopeExchanges().filter((e) => e.revealed).sort((a, b) => (b.revealedAt || 0) - (a.revealedAt || 0));
  if (activeCategory === 'enveloppes' || (activeCategory === 'tous' && opened.length)) {
    html += opened.length ? opened.map((e) => `
      <div class="card card-terracotta">
        <div class="memory-meta"><span>Enveloppe ouverte ensemble</span><span>${e.revealedAt ? esc(new Date(e.revealedAt).toLocaleDateString('fr-CA')) : ''}</span></div>
        <p class="card-text" style="margin-bottom:10px;">« ${esc(e.text)} »</p>
        <button class="btn" data-reread="${esc(e.id)}">Relire nos réponses</button>
      </div>`).join('') : `
      <div class="card card-terracotta">
        <div class="card-kicker">Nos enveloppes</div>
        <p class="card-text" style="margin-bottom:0;">Les enveloppes que vous ouvrirez ensemble apparaîtront ici.</p>
      </div>
    `;
  }

  // Nos voix / Nos souvenirs : tous les partages avec un vocal ou une photo, des deux.
  const mediaCards = (field) => [
    ...[...dailyNotes, ...stories, ...gratitudes].filter((x) => x[field]).map((x) => ({ x, mine: true, ts: idTs(x.id) })),
    ...[...pNotes, ...pStories, ...pGrats].filter((d) => d[field]).map((d) => ({ x: d, mine: false, ts: d.ts || 0 }))
  ].sort((a, b) => b.ts - a.ts).map(({ x, mine }) => `
      <div class="card${mine ? '' : ' from-partner'}">
        <div class="memory-meta"><span>${mine ? 'Toi' : fromLabel()}</span><span>${esc(x.date || '')}</span></div>
        ${mediaHTML(x, esc)}
        ${x.text ? `<p class="card-text" style="margin:8px 0 0; white-space:pre-line;">${esc(x.text)}</p>` : ''}
      </div>`).join('');

  if (activeCategory === 'voix') {
    const cards = mediaCards('audioUrl');
    html += cards || `
      <div class="card">
        <div class="card-kicker">Nos voix</div>
        <p class="card-text" style="margin-bottom:0;">Vos messages vocaux apparaîtront ici. Depuis <em>Aujourd’hui</em> : « Partager un moment », puis Vocal.</p>
      </div>
    `;
  }
  if (activeCategory === 'souvenirs') {
    const cards = mediaCards('photoUrl');
    if (cards) html += `<h3 class="section-heading">Vos photos</h3>${cards}`;
  }

  if (activeCategory === 'reves') {
    html += `
      <div class="card card-ochre">
        <div class="card-kicker">Nos rêves</div>
        <p class="card-text">Les expériences et les petites aventures que vous aimeriez vivre ensemble.</p>
        <button class="btn" data-go-reves>Ouvrir Nos rêves et projets</button>
      </div>
    `;
  }

  if (activeCategory === 'tous' || activeCategory === 'souvenirs') {
    html += `<h3 class="section-heading">Invitations photo</h3>`;
    html += photos.slice(0, 6).map((p) => `
      <button type="button" class="card card-with-img photo-invite" data-photo-invite="${esc(p.text)}" aria-label="Ajouter une photo : ${esc(p.text)}">
        <img src="./assets/images/nav-polaroids.webp" alt="" class="card-thumb" />
        <div>
          <div class="card-kicker">Invitation photo${p.requiresPartnerConsent ? ' • Accord mutuel requis' : ''}</div>
          <p class="card-text" style="margin-bottom:6px;">${esc(p.text)}</p>
          <span class="photo-invite-cta">📷 Ajouter une photo</span>
        </div>
      </button>
    `).join('');
  }

  body.innerHTML = html;
  body.querySelector('[data-go-reves]')?.addEventListener('click', () => { location.hash = '#jardin/reves'; });

  body.querySelectorAll('[data-photo-invite]').forEach((btn) => btn.addEventListener('click', () => {
    sharePhotoFrom(btn.dataset.photoInvite); // la galerie ou l'appareil photo s'ouvre dans le même geste
    location.hash = '#accueil';
  }));

  body.querySelectorAll('[data-reread]').forEach((btn) => btn.addEventListener('click', () => {
    focusEnvelope(btn.dataset.reread);
    location.hash = '#enveloppes';
  }));

  body.querySelectorAll('[data-pheart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pheart;
      reactToPartner(id, { heart: btn.getAttribute('aria-pressed') !== 'true' });
    });
  });

  body.querySelectorAll('[data-psend]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.psend;
      const input = body.querySelector(`[data-preply-input="${CSS.escape(id)}"]`);
      const text = input?.value?.trim();
      if (!text) return;
      input.defaultValue = text; // évite que l'écran attende la fin de la saisie
      reactToPartner(id, { reply: text });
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
