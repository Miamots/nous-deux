import {
  getTodayInspiration, nextInspiration, setTodayHidden, showInspiration,
  loadInspirations, loadBookmarks, isBookmarked, addBookmark, removeBookmark
} from './suggestions.js';
import { getCurrentUser } from './auth.js';
import { esc, loadData, loadJSON, saveJSON, toast, todayFr } from './utils.js';
import { focusEnvelope, ANSWERS_STORAGE_KEY } from './enveloppes.js';
import { setUniversIntent } from './univers.js';
import { setSouvenirsCategory } from './souvenirs.js';
import { loadGratitudes, saveGratitudes } from './gratitude.js';
import { getPartner, partnerMeteo, partnerItems } from './sync.js';

const ILLU = './assets/illustrations/accueil';
const METEO = './assets/illustrations/meteo';
const IMG = './assets/images';

/* ---------------------------------------------------------------------------
 * Météo intérieure : 9 météos au même rang, jusqu'à 2, aucune obligatoire.
 * Aucun niveau d'énergie. La météo ne sert jamais à déduire une émotion ni à choisir l'inspiration.
 * ------------------------------------------------------------------------- */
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
const MAX_WEATHERS = 2;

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

/* ---------------------------------------------------------------------------
 * Partage spontané : un seul flux, trois entrées + écriture libre.
 * Chaque partage est rangé à UN seul endroit de Notre histoire.
 * ------------------------------------------------------------------------- */
const SHARE_KINDS = [
  { id: 'journee', label: 'Un morceau de ma journée', hint: 'Un vécu, une pensée, une fierté, une petite victoire…', histoire: 'mots' },
  { id: 'aime', label: 'Quelque chose que j’aime de toi', hint: 'Une reconnaissance, un merci, un compliment…', histoire: 'bocal' },
  { id: 'garder', label: 'Un moment à garder', hint: 'Une anecdote, un souvenir, une phrase drôle…', histoire: 'histoires' }
];
const NOTE_TAGS = [
  { id: 'fierte', label: 'Une petite fierté' },
  { id: 'bonheur', label: 'Une joie' },
  { id: 'pensee', label: 'Une pensée' },
  { id: 'emotion', label: 'Une émotion' },
  { id: 'decouverte', label: 'Une découverte' },
  { id: 'preoccupation', label: 'Une préoccupation' },
  { id: 'comme_ca', label: 'Juste comme ça' }
];

/* Illustration décorative de l'inspiration, d'après sa famille (aucune influence sur le choix). */
const INSPIRATION_ART = {
  GRAT: `${IMG}/famille-par.webp`,
  DECO: `${IMG}/jardin-lanterne.webp`,
  MOM: `${IMG}/famille-tem.webp`,
  COMP: `${ILLU}/inspiration-ecoute.webp`,
  BES: `${IMG}/jardin-pousses.webp`,
  PART: `${ILLU}/partage-lettre.webp`,
  SOI: `${IMG}/nav-banc.webp`,
  REC: `${IMG}/nav-pont.webp`,
  HIST: `${IMG}/nav-polaroids.webp`,
  REVE: `${IMG}/jardin-boussole.webp`,
  'G:PAR': `${IMG}/nav-enveloppes.webp`,
  'G:TEM': `${IMG}/famille-tem.webp`,
  'G:SOU': `${IMG}/famille-tem.webp`, // les cafés, au choix de Valérie
  'G:TEN': `${IMG}/famille-ten.webp`,
  'G:ATT': `${IMG}/jardin-bouquet.webp`,
  'G:COM': `${ILLU}/inspiration-ecoute.webp`
};

/* Libellé du bouton « Ça me tente », selon ce qu'il ouvre réellement. */
const ACTION_HINT = {
  'share:journee': 'Ouvre « J’ai envie de te partager… », privé par défaut.',
  'share:aime': 'Ouvre « Quelque chose que j’aime de toi ». Rien n’est écrit à ta place.',
  'share:garder': 'Ouvre « Un moment à garder », privé par défaut.',
  reflection: 'Ouvre un petit espace d’écriture gardé pour toi.',
  meteo: 'Ouvre Ma météo intérieure.',
  univers: 'Ouvre Nos univers.',
  'univers:besoins': 'Ouvre tes trois besoins dans Nos univers.',
  'histoire:souvenirs': 'Ouvre les invitations photo de Notre histoire.'
};

const STORAGE_KEY = 'nous_deux_meteo';
const DAILY_NOTES_KEY = 'nous_deux_daily_notes';
const STORIES_KEY = 'nous_deux_stories';
const NEWS_SEEN_KEY = 'nous_deux_nouveaute_vue';
const PARTNER_SEEN_KEY = 'nous_deux_partenaire_vu'; // { ts } du dernier partage du partenaire déjà vu ici

/* ---------- Nouveau de mon partenaire (synchronisation) ---------- */
const PARTNER_KIND = {
  note: { title: 'Un petit morceau de sa journée', histoire: 'mots' },
  story: { title: 'Un moment à garder', histoire: 'histoires' },
  gratitude: { title: 'Un mot doux pour toi', histoire: 'bocal' }
};
function findPartnerNews() {
  const partner = getPartner();
  if (!partner) return null;
  const latest = ['note', 'story', 'gratitude'].flatMap((k) => partnerItems(k))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
  const seen = loadJSON(PARTNER_SEEN_KEY, { ts: 0 }).ts || 0;
  if (!latest || (latest.ts || 0) <= seen) return null;
  return { item: latest, partner };
}
const shorten = (t, n = 160) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);

/* ---------- Météo : chargement, migration douce, horodatage ---------- */
function loadMeteo() {
  const m = loadJSON(STORAGE_KEY, { weathers: [], needs: [], note: '', shared: false });
  if (!Array.isArray(m.weathers)) m.weathers = m.weather ? [m.weather] : []; // choix déjà fait en v12
  delete m.weather;
  // L'ancien niveau d'énergie (m.energy) n'est plus utilisé et n'est jamais converti en météo.
  m.weathers = m.weathers.filter((id) => WEATHER_OPTIONS.some((w) => w.id === id)).slice(0, MAX_WEATHERS);
  if (!Array.isArray(m.needs)) m.needs = [];
  return m;
}
const saveMeteo = (meteo) => { meteo.updatedAt = Date.now(); saveJSON(STORAGE_KEY, meteo); };

/** « 14 h 32 », « hier, 14 h 32 » ou « 12 déc., 14 h 32 ». */
function formatWhen(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const time = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  if (sameDay(d, now)) return time;
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return `hier, ${time}`;
  return `${d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })}, ${time}`;
}

const weatherArt = (opt) => `<span class="weather-art-wrap"><img src="${opt.img}" alt="" class="weather-art" width="40" height="40" decoding="async" /><span class="weather-emoji weather-fallback" aria-hidden="true">${opt.emoji}</span></span>`;

/* ---------- Nouveauté (mode démo) : une enveloppe pas encore répondue ---------- */
async function findNews() {
  const all = (await loadData('enveloppes')).filter((e) => e.status !== 'draft' && !e.optInRequired);
  const answers = loadJSON(ANSWERS_STORAGE_KEY, {});
  const open = all.filter((e) => !answers[e.id]);
  if (!open.length) return null;
  // Une seule enveloppe par jour, stable dans la journée.
  const dayNum = Math.floor(new Date(todayFr()).getTime() / 86400000);
  const env = open[dayNum % open.length];
  // Déjà ouverte aujourd'hui : on n'en remontre pas d'autre avant demain (aucune relance).
  if (loadJSON(NEWS_SEEN_KEY, {}).date === todayFr()) return null;
  return { kind: 'envelope', id: env.id, text: env.text };
}

/* ---------- État de l'écran (le temps de la session) ---------- */
let meteoOpen = false;
let composer = { open: false, kind: null, tag: null, prompt: null, shared: false };
let confirmation = null;   // { kind, shared }
let temptedId = null;      // « Ça me tente » sur une idée à vivre hors de l'appli (cette idée-là seulement)

export async function renderAccueil(container, { navigate }) {
  const user = getCurrentUser();
  const meteo = loadMeteo();
  const [{ item: insp, hidden: inspHidden }, news] = await Promise.all([
    getTodayInspiration({ needs: meteo.needs }),
    findNews()
  ]);
  const rerender = () => renderAccueil(container, { navigate });
  const partner = getPartner();
  const pm = partnerMeteo();
  const pmChosen = pm ? (pm.weathers || []).map((id) => WEATHER_OPTIONS.find((w) => w.id === id)).filter(Boolean) : [];
  const pmNeeds = pm ? (pm.needs || []).map((id) => NEED_OPTIONS.find((n) => n.id === id)?.label).filter(Boolean) : [];
  const partnerNews = findPartnerNews();

  const chosen = meteo.weathers.map((id) => WEATHER_OPTIONS.find((w) => w.id === id)).filter(Boolean);
  const needSummary = meteo.needs.slice(0, 2)
    .map((id) => NEED_OPTIONS.find((n) => n.id === id)?.label).filter(Boolean).join(' • ');

  const inspArt = insp && INSPIRATION_ART[insp.bucket];
  const tempted = !!insp && temptedId === insp.id;
  const saved = insp && isBookmarked(insp.id);
  const kind = SHARE_KINDS.find((k) => k.id === composer.kind);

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
        ${chosen.length
          ? `<span class="weather-stack">${chosen.map(weatherArt).join('')}</span>`
          : `<span class="weather-art-wrap"><img src="${METEO}/fenetre-ciel.webp" alt="" class="weather-art" width="40" height="40" decoding="async" /></span>`}
        <span class="meteo-pill-text">
          <span class="meteo-pill-kicker">${chosen.length ? `Ma météo · ${meteo.shared ? 'partagée' : 'privée'}` : 'Ma météo intérieure'}</span>
          ${chosen.length ? `
            <span class="meteo-pill-value">${esc(chosen.map((w) => w.label).join(' + '))}${meteo.updatedAt ? `<span class="meteo-time">${esc(formatWhen(meteo.updatedAt))}</span>` : ''}</span>
            ${needSummary ? `<span class="meteo-pill-needs">${esc(needSummary)}</span>` : ''}
          ` : `<span class="meteo-pill-value is-empty">Comment je me sens?</span>`}
        </span>
      </span>
      <span class="meteo-pill-action">${meteoOpen ? 'Fermer' : chosen.length ? 'Modifier' : 'Choisir'}</span>
    </button>

    ${meteoOpen ? `
      <div class="card" id="meteo-editor">
        <h2 class="card-title">Quelle est ta météo intérieure?</h2>
        <p class="helper-note" style="margin-bottom:8px;">Jusqu'à deux, si tu veux. Aucune n'est obligatoire; touche-la de nouveau pour la retirer.</p>
        <div class="meteo-grid">
          ${WEATHER_OPTIONS.map((opt) => {
            const on = meteo.weathers.includes(opt.id);
            return `
            <button type="button" class="weather-tile ${on ? 'selected' : ''}" data-weather="${opt.id}" aria-pressed="${on}">
              ${weatherArt(opt)}
              <span>${opt.label}</span>
            </button>`;
          }).join('')}
        </div>

        <label class="field-label">Ce qui me ferait du bien <span class="helper-note">(facultatif)</span></label>
        <div class="chips-wrap">
          ${NEED_OPTIONS.map((n) => `
            <button type="button" class="chip ${meteo.needs.includes(n.id) ? 'selected' : ''}" data-need="${n.id}" aria-pressed="${meteo.needs.includes(n.id)}">
              ${esc(n.label)}
            </button>
          `).join('')}
        </div>

        <label class="field-label" for="meteo-note">Quelque chose que j'aimerais que tu saches <span class="helper-note">(facultatif)</span></label>
        <input id="meteo-note" class="text-input" type="text" placeholder="Ex. Grosse journée, j'aurais besoin de 15 minutes en arrivant." value="${esc(meteo.note || '')}" />

        <label class="share-toggle">
          <input id="meteo-shared" type="checkbox" ${meteo.shared ? 'checked' : ''} />
          <span>Partager ma météo avec mon partenaire</span>
        </label>
        <p class="helper-note">Privée par défaut. Si tu la partages, ton partenaire verra ta ou tes météos, ce qui te ferait du bien, ton petit mot et l'heure. Tu peux la remettre privée en tout temps. Elle informe, sans créer d'engagement.</p>

        <div class="btn-row">
          <button id="btn-save-meteo" class="btn btn-primary">Enregistrer</button>
          ${chosen.length || meteo.needs.length || meteo.note ? '<button id="btn-clear-meteo" class="btn">Tout effacer</button>' : ''}
        </div>
      </div>
    ` : ''}

    ${pm && partner ? `
      <div class="meteo-pill meteo-pill--partner" role="group" aria-label="Météo de ${esc(partner.name)}">
        <span class="meteo-pill-main">
          ${pmChosen.length
            ? `<span class="weather-stack">${pmChosen.map(weatherArt).join('')}</span>`
            : `<span class="weather-art-wrap"><img src="${METEO}/fenetre-ciel.webp" alt="" class="weather-art" width="40" height="40" decoding="async" /></span>`}
          <span class="meteo-pill-text">
            <span class="meteo-pill-kicker">La météo de ${esc(partner.name)}</span>
            <span class="meteo-pill-value${pmChosen.length ? '' : ' is-empty'}">${pmChosen.length ? esc(pmChosen.map((w) => w.label).join(' + ')) : 'Un petit mot pour toi'}${pm.updatedAt ? `<span class="meteo-time">${esc(formatWhen(pm.updatedAt))}</span>` : ''}</span>
            ${pmNeeds.length ? `<span class="meteo-pill-needs">${esc(pmNeeds.join(' • '))}</span>` : ''}
            ${pm.note ? `<span class="partner-meteo-note">« ${esc(pm.note)} »</span>` : ''}
          </span>
        </span>
      </div>
    ` : ''}

    ${partnerNews ? `
      <div class="card card-sage card-with-img news-card partner-news">
        <img src="${ILLU}/partage-lettre.webp" alt="" class="card-thumb" />
        <div>
          <div class="card-kicker">Nouveau de ${esc(partnerNews.partner.name)}</div>
          <h2 class="card-title">${esc(PARTNER_KIND[partnerNews.item.kind]?.title || 'Un partage')}</h2>
          <p class="card-text" style="margin-bottom:10px; white-space:pre-line;">« ${esc(shorten(partnerNews.item.text || ''))} »</p>
          <button id="btn-open-partner-news" class="btn">Lire dans Notre histoire</button>
        </div>
      </div>
    ` : ''}

    ${news ? `
      <div class="card card-terracotta card-with-img news-card">
        <img src="${IMG}/nav-enveloppes.webp" alt="" class="card-thumb" />
        <div>
          <div class="card-kicker">Nouveauté</div>
          <h2 class="card-title">Une enveloppe vous attend</h2>
          <p class="card-text" style="margin-bottom:10px;">« ${esc(news.text)} »</p>
          <button id="btn-open-news" class="btn">Répondre en privé</button>
        </div>
      </div>
    ` : ''}

    ${!insp ? '' : inspHidden ? `
      <div class="card card-sage inspiration-quiet">
        <p class="card-text" style="margin:0;">L'inspiration du jour est mise de côté. Aucune pression.</p>
        <button id="btn-insp-show" class="link-btn">La revoir</button>
      </div>
    ` : `
      <div class="card card-sage${inspArt ? ' card-hero card-hero--top' : ''}" id="inspiration-card">
        ${inspArt ? `<img src="${inspArt}" alt="" class="hero-art deco-art${inspArt.includes('/illustrations/') ? '' : ' art-on-white'}" width="240" height="240" decoding="async" />` : ''}
        <div class="hero-text">
          <div class="card-kicker">Une inspiration pour aujourd'hui${insp.timeMax ? ` • ~${esc(insp.timeMax)} min` : ''}</div>
          <h2 class="card-title">${esc(insp.title)}</h2>
          <p class="card-text">${esc(insp.text)}</p>
          ${insp.title !== insp.familyLabel ? `<p class="inspiration-family">${esc(insp.familyLabel)}</p>` : ''}
        </div>
        ${tempted ? `
          <p class="inspiration-note">Belle idée. Rien à cocher : vis-la à ta façon, si le moment s'y prête. Tu peux aussi la garder pour plus tard.</p>
        ` : ''}
        <div class="btn-row">
          ${tempted ? '' : `<button id="btn-insp-go" class="btn btn-primary" ${ACTION_HINT[insp.action] ? `aria-describedby="insp-hint"` : ''}>Ça me tente</button>`}
          <button id="btn-insp-save" class="btn ${saved ? 'is-done' : ''}" aria-pressed="${saved}">${saved ? 'Gardée ✓' : 'Garder pour plus tard'}</button>
          <button id="btn-insp-other" class="btn">Autre idée</button>
        </div>
        ${!tempted && ACTION_HINT[insp.action] ? `<p class="helper-note" id="insp-hint" style="margin:8px 0 0;">${esc(ACTION_HINT[insp.action])}</p>` : ''}
        <div class="inspiration-links">
          <button id="btn-insp-later" class="link-btn">Pas maintenant</button>
          <button id="btn-envies" class="link-btn">Mes envies pour plus tard</button>
        </div>
      </div>
    `}

    <div class="card card-ochre${!composer.open ? ' card-hero card-hero--bottom' : ''}" id="share-card">
      ${!composer.open ? `
        <img src="${ILLU}/partage-lettre.webp" alt="" class="hero-art deco-art" width="230" height="212" decoding="async" />
        <div class="hero-text">
          <div class="card-kicker">Un petit morceau de mon univers</div>
          <h2 class="card-title">J’ai envie de te partager…</h2>
          <p class="card-text">Un mot, une voix, une photo.<br />Pour toi ou à partager.</p>
        </div>
        ${confirmation ? `
          <p class="helper-note" style="color:var(--olive); font-weight:600; margin-bottom:10px;">
            ${confirmation.shared ? 'Partagé' : 'Gardé pour toi'} dans Notre histoire.
            <button id="btn-see-histoire" class="link-btn">Voir</button>
          </p>` : ''}
        <button id="btn-open-note" class="btn btn-primary">Partager un moment</button>
      ` : `
        <div class="card-kicker">Un petit morceau de mon univers</div>
        <h2 class="card-title">J’ai envie de te partager…</h2>
        ${composer.prompt ? `
          <div class="composer-prompt">
            <span><strong>Inspiration :</strong> ${esc(composer.prompt)}</span>
            <button id="btn-drop-prompt" class="link-btn" aria-label="Retirer l'inspiration">Retirer</button>
          </div>` : ''}
        <p class="field-label" style="margin-top:6px;">Qu'as-tu envie de partager? <span class="helper-note">(facultatif, modifiable)</span></p>
        <div class="share-kinds" role="radiogroup" aria-label="Type de partage">
          ${SHARE_KINDS.map((k) => `
            <button type="button" class="share-kind ${composer.kind === k.id ? 'selected' : ''}" role="radio" aria-checked="${composer.kind === k.id}" data-kind="${k.id}">
              <strong>${esc(k.label)}</strong><span>${esc(k.hint)}</span>
            </button>
          `).join('')}
          <button type="button" class="share-kind ${!composer.kind ? 'selected' : ''}" role="radio" aria-checked="${!composer.kind}" data-kind="">
            <strong>Écrire librement</strong><span>Sans choisir de catégorie.</span>
          </button>
        </div>
        ${composer.kind !== 'aime' && composer.kind !== 'garder' ? `
          <div class="chips-wrap" style="margin-top:4px;" aria-label="Petite étiquette facultative">
            ${NOTE_TAGS.map((t) => `
              <button type="button" class="chip ${composer.tag === t.id ? 'selected' : ''}" data-note-tag="${t.id}" aria-pressed="${composer.tag === t.id}">${esc(t.label)}</button>
            `).join('')}
          </div>` : ''}
        <textarea id="daily-note-text" class="text-input" rows="4" placeholder="${esc(kind ? kind.hint : 'Écris ce que tu veux, comme ça vient…')}">${esc(composer.draft || '')}</textarea>
        <div class="visibility-choice" role="radiogroup" aria-label="Qui pourra le voir">
          <label><input type="radio" name="vis" value="moi" ${!composer.shared ? 'checked' : ''} /> Garder pour moi</label>
          <label><input type="radio" name="vis" value="partage" ${composer.shared ? 'checked' : ''} /> Partager avec mon partenaire</label>
        </div>
        <p class="helper-note">${composer.shared
          ? 'Ton partenaire pourra le lire dans Notre histoire. Aucun accusé de lecture, aucune réponse attendue.'
          : 'Visible par toi seulement, dans Notre histoire. Tu pourras choisir de le partager plus tard.'}</p>
        <div class="btn-row">
          <button id="btn-save-daily-note" class="btn btn-primary">${composer.shared ? 'Partager' : 'Garder'}</button>
          <button id="btn-cancel-note" class="btn">Annuler</button>
        </div>
      `}
    </div>

    <h3 class="section-heading">Tes intentions</h3>
    <div class="intent-grid">
      <button class="intent-tile intent-sage intent-tile-img" data-go="univers">
        <img src="${IMG}/jardin-bouquet.webp" alt="" class="intent-thumb" />
        <span>Lui faire plaisir</span>
      </button>
      <button class="intent-tile intent-ochre intent-tile-img" data-go="inspiration">
        <img src="${IMG}/famille-tem.webp" alt="" class="intent-thumb" />
        <span>Passer un moment</span>
      </button>
      <button class="intent-tile intent-slate intent-tile-img" data-go="enveloppes">
        <img src="${IMG}/nav-enveloppes.webp" alt="" class="intent-thumb" />
        <span>Mieux nous connaître</span>
      </button>
      <button class="intent-tile intent-terracotta intent-tile-img" data-go="souvenirs">
        <img src="${IMG}/nav-polaroids.webp" alt="" class="intent-thumb" />
        <span>Notre histoire</span>
      </button>
    </div>
  `;

  const $ = (sel) => container.querySelector(sel);

  /* ----- Météo ----- */
  $('#btn-toggle-meteo')?.addEventListener('click', () => { meteoOpen = !meteoOpen; rerender(); });

  container.querySelectorAll('[data-weather]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.weather;
    if (meteo.weathers.includes(id)) {
      meteo.weathers = meteo.weathers.filter((x) => x !== id);
    } else if (meteo.weathers.length >= MAX_WEATHERS) {
      toast('Jusqu’à deux météos. Retires-en une pour en choisir une autre.');
      return;
    } else {
      meteo.weathers.push(id);
    }
    meteo.note = $('#meteo-note')?.value?.trim() ?? meteo.note;
    saveMeteo(meteo);
    rerender();
  }));

  container.querySelectorAll('[data-need]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.need;
    meteo.needs = meteo.needs.includes(id) ? meteo.needs.filter((x) => x !== id) : [...meteo.needs, id];
    meteo.note = $('#meteo-note')?.value?.trim() ?? meteo.note;
    saveMeteo(meteo);
    rerender();
  }));

  $('#btn-save-meteo')?.addEventListener('click', () => {
    meteo.note = $('#meteo-note')?.value?.trim() || '';
    meteo.shared = !!$('#meteo-shared')?.checked;
    saveMeteo(meteo);
    meteoOpen = false;
    rerender();
  });

  $('#btn-clear-meteo')?.addEventListener('click', () => {
    saveMeteo({ weathers: [], needs: [], note: '', shared: meteo.shared });
    toast('Ta météo est effacée.');
    rerender();
  });

  /* ----- Nouveauté ----- */
  $('#btn-open-partner-news')?.addEventListener('click', () => {
    saveJSON(PARTNER_SEEN_KEY, { ts: partnerNews.item.ts || Date.now() });
    setSouvenirsCategory(PARTNER_KIND[partnerNews.item.kind]?.histoire || 'tous');
    navigate('souvenirs');
  });
  $('#btn-open-news')?.addEventListener('click', () => {
    saveJSON(NEWS_SEEN_KEY, { date: todayFr(), id: news.id });
    focusEnvelope(news.id);
    navigate('enveloppes');
  });

  /* ----- Inspiration ----- */
  $('#btn-insp-go')?.addEventListener('click', () => runInspiration(insp));
  $('#btn-insp-save')?.addEventListener('click', () => {
    if (isBookmarked(insp.id)) {
      removeBookmark(insp.id);
      toast('Idée retirée de tes envies.');
    } else {
      addBookmark(insp);
      toast('Idée gardée.', { action: 'Retirer', onAction: () => { removeBookmark(insp.id); rerender(); } });
    }
    rerender();
  });
  $('#btn-insp-other')?.addEventListener('click', async () => {
    temptedId = null;
    await nextInspiration({ needs: meteo.needs, currentId: insp.id });
    rerender();
  });
  $('#btn-insp-later')?.addEventListener('click', () => { setTodayHidden(true); temptedId = null; rerender(); });
  $('#btn-insp-show')?.addEventListener('click', () => { setTodayHidden(false); rerender(); });
  $('#btn-envies')?.addEventListener('click', () => openEnvies(rerender));

  function openComposer({ kind = null, prompt = null } = {}) {
    composer = { open: true, kind, tag: null, prompt, shared: false, draft: '' };
    confirmation = null;
    rerender();
    requestAnimationFrame(() => {
      $('#share-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      $('#daily-note-text')?.focus({ preventScroll: true });
    });
  }

  function runInspiration(item) {
    const [type, target] = item.action.split(':');
    if (type === 'share') return openComposer({ kind: target, prompt: item.text });
    if (type === 'reflection') return openComposer({ kind: 'journee', prompt: item.text });
    if (type === 'meteo') {
      meteoOpen = true; rerender();
      requestAnimationFrame(() => $('#meteo-editor')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
      return;
    }
    if (type === 'univers') { if (target) setUniversIntent(target); return navigate('univers'); }
    if (type === 'histoire') { setSouvenirsCategory(target || 'tous'); return navigate('souvenirs'); }
    if (type === 'envelope') {
      return loadData('enveloppes').then((all) => {
        const answers = loadJSON(ANSWERS_STORAGE_KEY, {});
        const pool = all.filter((e) => e.status !== 'draft' && e.ambiance === target);
        const env = pool.find((e) => !answers[e.id]) || pool[0];
        if (env) focusEnvelope(env.id);
        navigate('enveloppes');
      });
    }
    // Idée à vivre hors de l'appli : on n'enregistre rien, on ne coche rien.
    temptedId = item.id;
    rerender();
  }

  /* ----- Partage ----- */
  const keepDraft = () => { if (composer.open) composer.draft = $('#daily-note-text')?.value || ''; };

  $('#btn-open-note')?.addEventListener('click', () => openComposer());
  $('#btn-see-histoire')?.addEventListener('click', () => {
    setSouvenirsCategory(SHARE_KINDS.find((k) => k.id === confirmation?.kind)?.histoire || 'mots');
    navigate('souvenirs');
  });
  $('#btn-cancel-note')?.addEventListener('click', () => { composer = { open: false }; rerender(); });
  $('#btn-drop-prompt')?.addEventListener('click', () => { keepDraft(); composer.prompt = null; rerender(); });
  container.querySelectorAll('[data-kind]').forEach((btn) => btn.addEventListener('click', () => {
    keepDraft(); composer.kind = btn.dataset.kind || null; rerender();
  }));
  container.querySelectorAll('[data-note-tag]').forEach((btn) => btn.addEventListener('click', () => {
    keepDraft(); composer.tag = composer.tag === btn.dataset.noteTag ? null : btn.dataset.noteTag; rerender();
  }));
  container.querySelectorAll('input[name="vis"]').forEach((r) => r.addEventListener('change', () => {
    keepDraft(); composer.shared = r.value === 'partage' && r.checked; rerender();
  }));

  $('#btn-save-daily-note')?.addEventListener('click', () => {
    const text = $('#daily-note-text')?.value?.trim();
    if (!text) { $('#daily-note-text')?.focus(); toast('Écris quelques mots d’abord.'); return; }
    const shared = !!composer.shared;
    const stamp = { date: todayFr(), shared };
    if (composer.kind === 'aime') {
      const list = loadGratitudes();
      list.unshift({ id: 'grat-' + Date.now(), text, ...stamp });
      saveGratitudes(list);
    } else if (composer.kind === 'garder') {
      const list = loadJSON(STORIES_KEY, []);
      list.unshift({ id: 'story-' + Date.now(), text, ...stamp });
      saveJSON(STORIES_KEY, list);
    } else {
      const tagLabel = NOTE_TAGS.find((t) => t.id === composer.tag)?.label
        || (composer.kind === 'journee' ? 'Un morceau de ma journée' : 'Juste comme ça');
      const notes = loadJSON(DAILY_NOTES_KEY, []);
      notes.unshift({ id: 'note-' + Date.now(), tag: tagLabel, text, ...stamp, hearted: false, reply: '' });
      saveJSON(DAILY_NOTES_KEY, notes);
    }
    confirmation = { kind: composer.kind || 'journee', shared };
    composer = { open: false };
    rerender();
  });

  /* ----- Intentions ----- */
  container.querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => {
    if (el.dataset.go === 'inspiration') {
      $('#inspiration-card, .inspiration-quiet')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    navigate(el.dataset.go);
  }));
}

/* ---------- Mes envies pour plus tard : liste privée, sans échéance ni compteur ---------- */
async function openEnvies(rerender) {
  document.querySelector('.sheet-backdrop')?.remove();
  const pool = await loadInspirations();
  const list = loadBookmarks();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Mes envies pour plus tard">
      <h2 class="card-title">Mes envies pour plus tard</h2>
      <p class="helper-note" style="margin-bottom:12px;">Visible par toi seulement. Aucune échéance : reprends une idée quand ça te tente.</p>
      <div class="envies-list">
        ${list.length ? list.map((b) => {
          const item = pool.find((i) => i.id === b.id);
          return `
            <div class="envie-item">
              ${item
                ? `<p class="envie-family">${esc(item.familyLabel)}</p><p class="envie-text">${esc(item.text)}</p>`
                : `<p class="envie-text helper-note">Cette idée n'est plus disponible.</p>`}
              <div class="btn-row">
                ${item ? `<button class="btn" data-envie-open="${esc(b.id)}">Revoir</button>` : ''}
                <button class="btn" data-envie-remove="${esc(b.id)}">Retirer</button>
              </div>
            </div>`;
        }).join('') : '<p class="card-text">Rien de gardé pour l’instant. Le bouton « Garder pour plus tard » d’une inspiration la dépose ici.</p>'}
      </div>
      <div class="btn-row" style="margin-top:12px;"><button class="btn btn-primary" id="btn-close-envies">Fermer</button></div>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  wrap.querySelector('#btn-close-envies').addEventListener('click', close);
  wrap.querySelectorAll('[data-envie-remove]').forEach((btn) => btn.addEventListener('click', () => {
    removeBookmark(btn.dataset.envieRemove);
    close(); rerender(); openEnvies(rerender);
  }));
  wrap.querySelectorAll('[data-envie-open]').forEach((btn) => btn.addEventListener('click', () => {
    showInspiration(btn.dataset.envieOpen);
    temptedId = null;
    close(); rerender();
    requestAnimationFrame(() => document.querySelector('#inspiration-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }));
  wrap.querySelector('button')?.focus();
}
