import { loadGestes, filterAndPickGeste } from './suggestions.js';
import { getCurrentUser } from './auth.js';
import { esc, loadJSON, saveJSON, toast, todayFr } from './utils.js';

const ILLU = './assets/illustrations/accueil';

const METEO = './assets/illustrations/meteo';

// Les 9 météos intérieures : toutes au même rang, aucune n'est « meilleure » qu'une autre.
const WEATHER_OPTIONS = [
  { id: 'ensoleille', emoji: '☀️', label: 'Ensoleillé' },
  { id: 'eclaircies', emoji: '🌤️', label: 'Éclaircies' },
  { id: 'nuageux', emoji: '☁️', label: 'Nuageux' },
  { id: 'brouillard', emoji: '🌫️', label: 'Brouillard' },
  { id: 'pluie', emoji: '🌧️', label: 'Pluie' },
  { id: 'orage', emoji: '⛈️', label: 'Orage' },
  { id: 'vent', emoji: '🌬️', label: 'Vent' },
  { id: 'arc-en-ciel', emoji: '🌈', label: 'Arc-en-ciel' },
  { id: 'ciel-etoile', emoji: '🌙', label: 'Ciel étoilé' }
].map((w) => ({ ...w, img: `${METEO}/${w.id}.webp` }));

// Ancien « niveau d'énergie » (retiré) : on reprend le choix déjà fait une seule fois.
const LEGACY_ENERGY = { pleine: 'ensoleille', moyenne: 'eclaircies', douce: 'nuageux', a_plat: 'pluie' };

// Illustration décorative de l'idée du jour, choisie d'après la famille de l'idée affichée.
// Aucune influence sur le choix de l'idée. Famille inconnue => pas d'image.
const IDEA_ART = {
  PAR: './assets/images/nav-enveloppes.webp',
  TEM: './assets/images/famille-tem.webp',
  SOU: './assets/images/famille-tem.webp', // les cafés, au choix de Valérie
  TEN: './assets/images/famille-ten.webp',
  ATT: './assets/images/jardin-bouquet.webp',
  COM: `${ILLU}/inspiration-ecoute.webp`
};

/** Petit dessin météo; si l'image ne charge pas, l'emoji d'origine prend le relais. */
const weatherArt = (opt) => `<span class="weather-art-wrap"><img src="${opt.img}" alt="" class="weather-art" width="40" height="40" decoding="async" /><span class="weather-emoji weather-fallback" aria-hidden="true">${opt.emoji}</span></span>`;

const NEED_OPTIONS = [
  { id: 'me_deposer', label: 'Me déposer' },
  { id: 'calme', label: 'Un peu de calme' },
  { id: 'jaser', label: 'Jaser' },
  { id: 'rire_ensemble', label: 'Rire ensemble' },
  { id: 'du_soutien', label: 'Du soutien' },
  { id: 'un_calin', label: 'Un câlin' },
  { id: 'bouger', label: 'Bouger' },
  { id: 'etre_seul', label: 'Être seul(e)' },
  { id: 'cote_a_cote', label: 'Du temps côte à côte' },
  { id: 'ne_rien_decider', label: 'Ne rien décider' },
  { id: 'initiative', label: 'Que tu prennes une initiative' },
  { id: 'moment_apres_dodo', label: 'Un moment après le dodo' },
  { id: 'relais', label: 'Disponible pour prendre le relais' },
  { id: 'legerete', label: 'Envie de légèreté' }
];

const NOTE_TAGS = [
  { id: 'fierte', label: 'Une petite fierté' },
  { id: 'bonheur', label: 'Un bonheur' },
  { id: 'pensee', label: 'Une pensée' },
  { id: 'emotion', label: 'Une émotion' },
  { id: 'decouverte', label: 'Une découverte' },
  { id: 'preoccupation', label: 'Une préoccupation' },
  { id: 'comme_ca', label: 'Juste comme ça' }
];

const STORAGE_KEY = 'nous_deux_meteo';
const DAILY_NOTES_KEY = 'nous_deux_daily_notes';

const DONE_KEY = 'nous_deux_gestes_faits';

function loadMeteo() {
  const m = loadJSON(STORAGE_KEY, { weather: null, needs: ['calme'], note: '', shared: false });
  if ('energy' in m) {
    if (!m.weather) m.weather = LEGACY_ENERGY[m.energy] || null;
    delete m.energy;
  }
  return m;
}
const saveMeteo = (meteo) => saveJSON(STORAGE_KEY, meteo);
const loadDailyNotes = () => loadJSON(DAILY_NOTES_KEY, []);
const saveDailyNotes = (list) => saveJSON(DAILY_NOTES_KEY, list);

let excludedIds = [];
let currentGeste = null;
let meteoOpen = false;
let noteOpen = false;
let selectedNoteTag = 'fierte';
let noteConfirmation = false;
let gesteLater = false;
let gesteDone = false;

export async function renderAccueil(container, { navigate }) {
  const user = getCurrentUser();
  const gestes = await loadGestes();
  const meteo = loadMeteo();
  if (!Array.isArray(meteo.needs)) meteo.needs = [];

  if (!currentGeste) {
    currentGeste = filterAndPickGeste(gestes, {
      excludedIds,
      needs: meteo.needs
    });
  }

  const selectedWeather = WEATHER_OPTIONS.find((w) => w.id === meteo.weather);
  const ideaArt = currentGeste && IDEA_ART[currentGeste.family];
  const needSummary = meteo.needs
    .slice(0, 2)
    .map((id) => NEED_OPTIONS.find((n) => n.id === id)?.label)
    .filter(Boolean)
    .join(' • ');

  container.innerHTML = `
    <div class="greeting-block greeting-hero">
      <img src="${ILLU}/arbres-accueil.webp" alt="" class="home-tree deco-art" width="480" height="360" decoding="async" fetchpriority="high" />
      <div class="greeting-text">
        <h1 class="greeting-title">Bonjour ${esc(user.displayName)}</h1>
        <p class="greeting-date">Cultivons un petit moment simple aujourd'hui.</p>
      </div>
    </div>

    <button id="btn-toggle-meteo" class="meteo-pill" aria-expanded="${meteoOpen}">
      <span class="meteo-pill-main">
        ${selectedWeather ? weatherArt(selectedWeather) : ''}
        <span class="meteo-pill-text">
          <span class="meteo-pill-kicker">Ma météo${meteo.shared ? ' (partagée)' : ' (privée)'}</span>
          <span class="meteo-pill-value${selectedWeather ? '' : ' is-empty'}">${selectedWeather ? esc(selectedWeather.label) : 'À choisir quand tu veux'}</span>
          ${needSummary ? `<span class="meteo-pill-needs">${esc(needSummary)}</span>` : ''}
        </span>
      </span>
      <span class="meteo-pill-action">${meteoOpen ? 'Fermer' : 'Modifier'}</span>
    </button>

    ${meteoOpen ? `
      <div class="card">
        <h2 class="card-title">Comment arrives-tu à la maison?</h2>
        <p class="helper-note" style="margin-bottom:8px;">Un petit aperçu de ton état du moment.</p>
        <div class="meteo-grid">
          ${WEATHER_OPTIONS.map((opt) => `
            <button type="button" class="weather-tile ${meteo.weather === opt.id ? 'selected' : ''}" data-weather="${opt.id}" aria-pressed="${meteo.weather === opt.id}">
              ${weatherArt(opt)}
              <span>${opt.label}</span>
            </button>
          `).join('')}
        </div>

        <label class="field-label">Ce qui me ferait du bien</label>
        <div class="chips-wrap">
          ${NEED_OPTIONS.map((n) => `
            <button type="button" class="chip ${meteo.needs.includes(n.id) ? 'selected' : ''}" data-need="${n.id}">
              ${esc(n.label)}
            </button>
          `).join('')}
        </div>

        <label class="field-label" for="meteo-note">Quelque chose que j'aimerais que tu saches</label>
        <input id="meteo-note" class="text-input" type="text" placeholder="Ex. J'aimerais prendre 15 minutes pour décrocher en arrivant." value="${esc(meteo.note || '')}" />

        <label class="share-toggle">
          <input id="meteo-shared" type="checkbox" ${meteo.shared ? 'checked' : ''} />
          <span>J'aimerais partager ma météo avec mon partenaire.</span>
        </label>
        <p class="helper-note">Cette météo est temporaire et peut être modifiée à tout moment. Elle informe sans créer d'engagement automatique.</p>

        <div class="btn-row">
          <button id="btn-save-meteo" class="btn btn-primary">Enregistrer</button>
        </div>
      </div>
    ` : ''}

    <div class="card card-ochre${!noteOpen ? ' card-hero card-hero--bottom' : ''}">
      ${!noteOpen ? `
        <img src="${ILLU}/partage-lettre.webp" alt="" class="hero-art deco-art" width="230" height="212" decoding="async" />
        <div class="hero-text">
          <div class="card-kicker">Un petit morceau de mon univers</div>
          <h2 class="card-title">J’ai envie de te partager…</h2>
          <p class="card-text">Un mot, une voix, une photo.<br />Pour toi ou à partager.</p>
        </div>
        ${noteConfirmation ? `<p class="helper-note" style="color:var(--olive); font-weight:600; margin-bottom:10px;">Ton partage a bien été déposé dans Notre histoire.</p>` : ''}
        <button id="btn-open-note" class="btn btn-primary">Partager un moment</button>
      ` : `
        <div class="card-kicker">Un petit morceau de mon univers</div>
        <h2 class="card-title">J’ai envie de te partager…</h2>
        <div class="chips-wrap" style="margin-top:4px;">
          ${NOTE_TAGS.map((t) => `
            <button type="button" class="chip ${selectedNoteTag === t.id ? 'selected' : ''}" data-note-tag="${t.id}">
              ${esc(t.label)}
            </button>
          `).join('')}
        </div>
        <textarea id="daily-note-text" class="text-input" rows="3" placeholder="Ex. J’ai découvert quelque chose sur moi aujourd’hui, j’ai vécu un moment difficile ou une petite fierté..."></textarea>
        <label class="share-toggle">
          <input id="daily-note-share" type="checkbox" checked />
          <span>Partager avec mon partenaire dans Notre histoire</span>
        </label>
        <p class="helper-note">Aucun accusé de lecture ni réponse obligatoire : seulement un cœur facultatif ou quelques mots spontanés.</p>
        <div class="btn-row">
          <button id="btn-save-daily-note" class="btn btn-primary">Déposer</button>
          <button id="btn-cancel-note" class="btn">Annuler</button>
        </div>
      `}
    </div>

    ${gesteLater ? `
    <div class="card card-sage">
      <div class="card-kicker">L'idée du jour</div>
      <p class="card-text">C'est noté, on garde ça pour plus tard. Aucune pression.</p>
      <button id="btn-back-idea" class="btn">Me proposer une idée</button>
    </div>
    ` : `
    <div class="card card-sage${ideaArt ? ' card-hero card-hero--top' : ''}">
      ${ideaArt ? `<img src="${ideaArt}" alt="" class="hero-art deco-art${ideaArt.includes('/illustrations/') ? '' : ' art-on-white'}" width="240" height="240" decoding="async" />` : ''}
      <div class="hero-text">
        <div class="card-kicker">L'idée du jour • ~${esc(currentGeste.timeMax)} min</div>
        <h2 class="card-title">${esc(currentGeste.familyLabel)}</h2>
        <p class="card-text">${esc(currentGeste.text)}</p>
      </div>
      <div class="btn-row">
        <button id="btn-faire" class="btn btn-primary ${gesteDone ? 'is-done' : ''}" ${gesteDone ? 'disabled' : ''}>${gesteDone ? 'Fait ✓' : 'Faire'}</button>
        <button id="btn-autre" class="btn">Autre idée</button>
        ${gesteDone ? '' : '<button id="btn-later" class="btn">Pas maintenant</button>'}
      </div>
    </div>
    `}

    <div class="card card-terracotta card-with-img">
      <img src="./assets/images/nav-enveloppes.webp" alt="" class="card-thumb" />
      <div>
        <div class="card-kicker">Nouveauté</div>
        <h2 class="card-title">Une enveloppe vous attend</h2>
        <p class="card-text" style="margin-bottom:10px;">Chacun répond de son côté; les réponses sont révélées ensemble seulement avec vos deux accords.</p>
        <button id="btn-open-env" class="btn">Découvrir les enveloppes</button>
      </div>
    </div>

    <h3 class="section-heading">Tes intentions</h3>
    <div class="intent-grid">
      <button class="intent-tile intent-sage intent-tile-img" data-go="univers">
        <img src="./assets/images/jardin-bouquet.webp" alt="" class="intent-thumb" />
        <span>Lui faire plaisir</span>
      </button>
      <button class="intent-tile intent-ochre intent-tile-img" data-go="accueil">
        <img src="./assets/images/famille-tem.webp" alt="" class="intent-thumb" />
        <span>Passer un moment</span>
      </button>
      <button class="intent-tile intent-slate intent-tile-img" data-go="enveloppes">
        <img src="./assets/images/nav-enveloppes.webp" alt="" class="intent-thumb" />
        <span>Mieux nous connaître</span>
      </button>
      <button class="intent-tile intent-terracotta intent-tile-img" data-go="souvenirs">
        <img src="./assets/images/nav-polaroids.webp" alt="" class="intent-thumb" />
        <span>Notre histoire</span>
      </button>
    </div>
  `;

  container.querySelector('#btn-toggle-meteo')?.addEventListener('click', () => {
    meteoOpen = !meteoOpen;
    renderAccueil(container, { navigate });
  });

  container.querySelectorAll('[data-weather]').forEach((btn) => {
    btn.addEventListener('click', () => {
      // Toucher la météo déjà choisie la retire (aucune obligation d'en avoir une).
      meteo.weather = meteo.weather === btn.dataset.weather ? null : btn.dataset.weather;
      saveMeteo(meteo);
      renderAccueil(container, { navigate });
    });
  });

  container.querySelectorAll('[data-need]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.need;
      if (meteo.needs.includes(id)) {
        meteo.needs = meteo.needs.filter((x) => x !== id);
      } else {
        meteo.needs.push(id);
      }
      saveMeteo(meteo);
      renderAccueil(container, { navigate });
    });
  });

  container.querySelector('#btn-save-meteo')?.addEventListener('click', () => {
    meteo.note = container.querySelector('#meteo-note')?.value?.trim() || '';
    meteo.shared = !!container.querySelector('#meteo-shared')?.checked;
    saveMeteo(meteo);
    meteoOpen = false;
    currentGeste = filterAndPickGeste(gestes, {
      excludedIds,
      needs: meteo.needs
    });
    renderAccueil(container, { navigate });
  });

  container.querySelector('#btn-open-note')?.addEventListener('click', () => {
    noteOpen = true;
    noteConfirmation = false;
    renderAccueil(container, { navigate });
  });

  container.querySelector('#btn-cancel-note')?.addEventListener('click', () => {
    noteOpen = false;
    renderAccueil(container, { navigate });
  });

  container.querySelectorAll('[data-note-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedNoteTag = btn.dataset.noteTag;
      renderAccueil(container, { navigate });
    });
  });

  container.querySelector('#btn-save-daily-note')?.addEventListener('click', () => {
    const text = container.querySelector('#daily-note-text')?.value?.trim();
    if (!text) return;
    const shared = !!container.querySelector('#daily-note-share')?.checked;
    const tagLabel = NOTE_TAGS.find((t) => t.id === selectedNoteTag)?.label || 'Juste comme ça';
    const notes = loadDailyNotes();
    notes.unshift({
      id: 'note-' + Date.now(),
      tag: tagLabel,
      text,
      date: todayFr(),
      shared,
      hearted: false,
      reply: ''
    });
    saveDailyNotes(notes);
    noteOpen = false;
    noteConfirmation = true;
    renderAccueil(container, { navigate });
  });

  container.querySelector('#btn-faire')?.addEventListener('click', () => {
    const done = loadJSON(DONE_KEY, []);
    done.unshift({ id: currentGeste.id, text: currentGeste.text, date: todayFr() });
    saveJSON(DONE_KEY, done.slice(0, 200));
    gesteDone = true;
    toast('Beau geste 🌱 Il est noté pour toi seulement.');
    renderAccueil(container, { navigate });
  });

  container.querySelector('#btn-later')?.addEventListener('click', () => {
    gesteLater = true;
    renderAccueil(container, { navigate });
  });

  container.querySelector('#btn-back-idea')?.addEventListener('click', () => {
    gesteLater = false;
    renderAccueil(container, { navigate });
  });

  container.querySelector('#btn-autre')?.addEventListener('click', () => {
    gesteDone = false;
    excludedIds.push(currentGeste.id);
    currentGeste = filterAndPickGeste(gestes, {
      excludedIds,
      needs: meteo.needs
    });
    renderAccueil(container, { navigate });
  });

  container.querySelector('#btn-open-env')?.addEventListener('click', () => navigate('enveloppes'));
  container.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.go));
  });
}
