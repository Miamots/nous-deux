import {
  getTodayInspiration, nextInspiration, setTodayHidden, showInspiration,
  loadInspirations, loadBookmarks, isBookmarked, addBookmark, removeBookmark, partnerUniversAvailable, setEnvieShared
} from './suggestions.js';
import { getCurrentUser } from './auth.js';
import { esc, loadData, loadJSON, saveJSON, toast, todayFr } from './utils.js';
import { focusEnvelope, ANSWERS_STORAGE_KEY } from './enveloppes.js';
import { setUniversIntent } from './univers.js';
import { setSouvenirsCategory } from './souvenirs.js';
import { loadGratitudes, saveGratitudes } from './gratitude.js';
import {
  getPartner, partnerMeteo, isLinked, uploadMedia, canUploadMedia, sendInvite, answerInvite, envelopeExchange
} from './sync.js';
import { nouveautes, markSeen, partnerMeteoIsNew } from './nouveautes.js';
import { shrinkPhoto, createRecorder, voiceSupported, fmtDur, MAX_VOICE_SECONDS } from './media.js';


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
  'G:COM': `${ILLU}/inspiration-ecoute.webp`,
  ENV: `${IMG}/nav-enveloppes.webp`,
  ACT: `${IMG}/famille-tem.webp`,
  QUIZ: `${IMG}/jardin-pousses.webp`,   // v19 : quiz « Je me découvre »
  QUIZ2: `${IMG}/jardin-oiseaux.webp`   // v19 : quiz à deux
};

/** Depuis « Une attention pour toi », « Passer un moment » ou Nos univers : afficher cette idée et ouvrir son choix de suite. */
export function tryIdea(id) {
  showInspiration(id);
  chooserFor = id;
  tempted = null;
  justTried = true;
}
let justTried = false;
let lastRerender = null;
let scrollToShare = false;

/** v19 — Depuis Mon jardin intérieur : un NOUVEAU brouillon de partage, avec seulement le texte choisi par l'auteur.
 * La page du journal reste privée; rien ne part tant que la personne n'a pas touché « Partager ». */
export function shareFromJournal(text) {
  composer = freshComposer({ kind: null, draft: String(text || ''), shared: isLinked(), prompt: null });
  confirmation = null;
  chooserFor = null;
  scrollToShare = true;
}

/* ---------- Petites inspirations prêtes à vivre (data/materiel.json) ----------
 * Questions à deviner (DEV01–DEV60) et petits jeux (JEU01–JEU20), raccordés aux inspirations existantes.
 * Rien n'est envoyé ni enregistré : « Une autre question » change seulement la question affichée. */
const chosenQuestion = {};           // id d'inspiration → id de question affichée
const RECENT_Q_KEY = 'nous_deux_questions_vues';
function pickQuestion(mat, itemId, avoid) {
  const recent = loadJSON(RECENT_Q_KEY, []);
  const pool = mat.questions.filter((q) => q.id !== avoid && !recent.includes(q.id));
  const list = pool.length ? pool : mat.questions.filter((q) => q.id !== avoid);
  const q = list[Math.floor(Math.random() * list.length)];
  chosenQuestion[itemId] = q.id;
  saveJSON(RECENT_Q_KEY, [q.id, ...recent].slice(0, 20)); // évite les répétitions immédiates
  return q;
}
const questionOf = (mat, itemId) => mat.questions.find((q) => q.id === chosenQuestion[itemId]) || pickQuestion(mat, itemId);
const gameById = (mat, id) => mat.games.find((g) => g.id === id);
const dayHash = (str) => { let h = 7; for (const c of str + new Date().toLocaleDateString('fr-CA')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Le détail concret à afficher pour une inspiration (ou '' s'il n'y en a pas). */
function materialHTML(item, mat, pool) {
  const m = mat?.map?.[item.id];
  if (!m) return '';
  let h = '';
  if (m.questions) {
    const q = questionOf(mat, item.id);
    h += `
      <div class="material-q">
        <div class="card-kicker">Une question à deviner</div>
        <p class="material-question">« ${esc(q.text)} »</p>
        <p class="helper-note">${esc(m.questions.consigne)}</p>
        <p class="helper-note">Une question trop personnelle? Passez-la, simplement.${m.questions.more ? ' Une autre peut suivre, tant que ça vous tente.' : ''}</p>
        <button type="button" class="btn" id="btn-other-question">Une autre question</button>
      </div>`;
  }
  (m.games || []).forEach(({ id, note }) => {
    const g = gameById(mat, id);
    if (!g) return;
    h += `
      <div class="material-game">
        <div class="card-kicker">${esc(g.title)} · ${esc(g.duration)}</div>
        <p class="card-text">${esc(g.text)}</p>
        ${g.materiel && g.materiel !== 'Aucun' ? `<p class="helper-note">Matériel : ${esc(g.materiel)}</p>` : ''}
        ${note ? `<p class="helper-note">${esc(note)}</p>` : ''}
      </div>`;
  });
  if (m.example) h += `<p class="card-text material-example">${esc(m.example)}</p>`;
  if (m.activities) {
    const acts = pool.filter((a) => a.type === 'activity' && (!m.activities.setting || m.activities.setting.some((x) => a.setting?.includes(x))));
    const pick = [...acts].sort((a, b) => dayHash(a.id) - dayHash(b.id)).slice(0, m.activities.count);
    const meta = (a) => [a.timeMax ? `${a.timeMax} min` : '', { 0: 'Gratuit', $: '$', $$: '$$' }[a.budgetBand], { M: 'À la maison', E: 'Dehors', P: 'À planifier', L: 'Partout' }[a.setting?.[0]]].filter(Boolean).join(' · ');
    h += `
      <div class="material-game">
        <p class="helper-note">${esc(m.activities.intro)}</p>
        ${pick.map((a) => `<p class="card-text" style="margin-bottom:2px;">• ${esc(a.text)}</p><p class="helper-note">${esc(meta(a))}</p>`).join('')}
      </div>`;
  }
  if (m.variants?.length) {
    h += `
      <details class="material-variants">
        <summary>Une autre façon de le vivre <span class="helper-note">(facultatif)</span></summary>
        ${m.variants.map(({ id, note }) => {
          const g = gameById(mat, id);
          return g ? `
          <div class="material-game">
            <div class="card-kicker">${esc(g.title)} · ${esc(g.duration)}</div>
            <p class="card-text">${esc(g.text)}</p>
            ${g.materiel && g.materiel !== 'Aucun' ? `<p class="helper-note">Matériel : ${esc(g.materiel)}</p>` : ''}
            ${note ? `<p class="helper-note">${esc(note)}</p>` : ''}
          </div>` : '';
        }).join('')}
      </details>`;
  }
  return h ? `<div class="material-block">${h}</div>` : '';
}

/** Ce qui part avec une invitation : la question ou les consignes exactes choisies (texte figé). */
function materialForInvite(item, mat) {
  const m = mat?.map?.[item.id];
  if (!m) return '';
  if (m.questions) return `Question : « ${questionOf(mat, item.id).text} »\n${m.questions.consigne}`;
  const g = m.games?.[0] && gameById(mat, m.games[0].id);
  if (g) return `${g.title} (${g.duration}) : ${g.text}`;
  return m.example || '';
} // pour redessiner Aujourd'hui quand une photo choisie ailleurs arrive

/** Depuis une invitation photo (Histoire) : ouvrir le partage avec l'invitation en rappel et choisir la photo tout de suite. */
export function sharePhotoFrom(prompt) {
  composer = freshComposer({ kind: 'garder', prompt, shared: isLinked(), focus: 'photo' });
  confirmation = null;
  if (canUploadMedia()) {
    pickPhoto((photo) => { composer.photo = photo; if (location.hash === '#accueil') lastRerender?.(); });
  }
}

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

const STORAGE_KEY = 'nous_deux_meteo';
const DAILY_NOTES_KEY = 'nous_deux_daily_notes';
const STORIES_KEY = 'nous_deux_stories';

const shorten = (t, n = 160) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);

/* ---------------------------------------------------------------------------
 * « Ça me tente » : comment vivre l'inspiration. Les suites de chaque inspiration
 * viennent de data/realisations.json (modes). L'appli fait le pont vers l'action,
 * sans jamais obliger à passer par elle.
 * ------------------------------------------------------------------------- */
const ICON = {
  vive: '<path d="M4 5h16v10H9l-4 4v-4H4z"/>',
  ecrit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  vocal: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  enveloppe: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M3 7l9 6 9-6"/>',
  reflexion: '<path d="M5 19c0-8 6-13 14-14-1 8-6 14-14 14z"/><path d="M5 19l7-7"/>',
  moment: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M8 4v2M11 3v3"/>',
  inviter: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M10 15h4M12 13v4"/>',
  univers: '<circle cx="12" cy="12" r="8"/><path d="M15 9l-2 4-4 2 2-4z"/>',
  meteo: '<circle cx="9" cy="10" r="3"/><path d="M9 3v2M3 10h2M4.8 5.8l1.4 1.4M10 19h8a3 3 0 0 0 0-6 4 4 0 0 0-7.5 1"/>'
};
const svgIcon = (m) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[m] || ''}</svg>`;

function modeInfo(mode, item, partnerName) {
  const n = partnerName || 'ton partenaire';
  return {
    vive: ['De vive voix', 'Lui en parler naturellement.'],
    ecrit: ['Par écrit', isLinked() ? 'Lui envoyer un petit mot.' : 'Écrire quelques mots.'],
    vocal: ['Avec ma voix', 'Lui enregistrer un message vocal.'],
    photo: ['Avec une photo', 'Lui envoyer une photo, avec quelques mots si tu veux.'],
    enveloppe: ['Une enveloppe', isLinked() ? `Une question à ouvrir avec ${n}.` : 'Une question à méditer.'],
    reflexion: ['Pour moi', 'Un petit espace d’écriture gardé pour toi.'],
    moment: ['Dans la vraie vie', item.hasMaterial ? 'Jouer ensemble, de vive voix.' : 'À vivre à ta façon, hors de l’appli.'],
    inviter: [`Inviter ${n}`, 'Lui proposer ce moment dans l’appli.'],
    univers: ['Nos univers', item.needsSharedUnivers ? `Ouvrir ce que ${n} t’a partagé.` : item.univers === 'besoins' ? 'Ouvrir tes trois besoins essentiels.' : 'Ouvrir vos préférences.'],
    meteo: ['Ma météo', 'Ouvrir Ma météo intérieure.']
  }[mode] || [mode, ''];
}

/** Suites possibles pour une inspiration (anciennes données : déduites de « action »). */
function availableModes(item) {
  let modes = item.modes?.length ? [...item.modes] : (() => {
    const [type] = String(item.action || 'offline').split(':');
    return {
      share: ['vive', 'ecrit'], reflection: ['reflexion'], meteo: ['meteo'], univers: ['univers'],
      envelope: ['enveloppe'], histoire: ['photo', 'vive'], offline: ['moment']
    }[type] || ['moment'];
  })();
  // On masque ce qui n'est pas réalisable ici et maintenant.
  if (!isLinked()) modes = modes.filter((m) => !['vocal', 'photo', 'inviter'].includes(m) && !(m === 'enveloppe' && item.envelopeText));
  if (item.needsSharedUnivers && !partnerUniversAvailable(item)) modes = modes.filter((m) => m !== 'univers');
  if (!voiceSupported()) modes = modes.filter((m) => m !== 'vocal');
  return modes.length ? modes : ['moment'];
}
const SHARE_MODES = new Set(['ecrit', 'vocal', 'photo']);

/* ---------- État de l'écran (le temps de la session) ---------- */
let meteoOpen = false;
let composer = { open: false };
let confirmation = null;   // { kind, shared }
let chooserFor = null;     // id de l'inspiration dont on choisit la suite
let tempted = null;        // { id, mode } : idée à vivre de vive voix ou hors de l'appli
let recorder = null;

function freshComposer(extra = {}) {
  return { open: true, kind: null, tag: null, prompt: null, shared: false, draft: '', photo: null, audio: null, recording: false, ...extra };
}

/** Choisir une photo : l'input est créé et ouvert dans le geste même (exigence des navigateurs). */
function pickPhoto(onPicked) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const blob = await shrinkPhoto(file);
      onPicked({ blob, url: URL.createObjectURL(blob) });
    } catch { toast('Cette photo n’a pas pu être ouverte.'); }
  });
  input.click();
}

const previewOf = (d) => d.text ? `« ${shorten(d.text)} »` : d.photoUrl ? '📷 Une photo' : d.audioUrl ? '🎙️ Un message vocal' : '';
const more = (n, word) => (n > 1 ? `<p class="helper-note news-more">et ${n - 1} autre${n > 2 ? 's' : ''} ${word}</p>` : '');

function nouveauteHTML(n) {
  const name = esc(n.partner?.name || 'Ton partenaire');
  const card = (cls, thumb, title, body, actions) => `
      <div class="card ${cls} card-with-img news-card">
        <img src="${thumb}" alt="" class="card-thumb" />
        <div>
          <div class="card-kicker">Nouveauté</div>
          <h2 class="card-title">${title}</h2>
          ${body}
          <div class="btn-row">${actions}</div>
        </div>
      </div>`;
  if (n.type === 'invite') {
    const i = n.item;
    return card('card-ochre', `${IMG}/famille-tem.webp`, `${name} te propose un moment à deux.`,
      `<p class="card-text" style="margin-bottom:4px;"><strong>${esc(i.title)}</strong>${i.when ? ` · ${esc(i.when)}` : ''}</p>
       ${i.detail ? `<p class="card-text invite-detail">${esc(i.detail)}</p>` : ''}
       ${i.note ? `<p class="card-text" style="margin-bottom:10px; white-space:pre-line;">« ${esc(i.note)} »</p>` : '<div style="height:6px"></div>'}`,
      `<button class="btn btn-primary" data-inv-yes="${esc(i.id)}">Avec plaisir</button>
       <button class="btn" data-inv-later="${esc(i.id)}">Une autre fois</button>`);
  }
  if (n.type === 'reveal') {
    return card('card-terracotta', `${IMG}/nav-enveloppes.webp`, 'Votre enveloppe est prête à être ouverte!',
      `<p class="card-text" style="margin-bottom:10px;">« ${esc(n.item.text)} »</p>`,
      `<button class="btn" data-news-env="${esc(n.item.id)}">Ouvrir</button>`);
  }
  if (n.type === 'envelope') {
    return card('card-terracotta', `${IMG}/nav-enveloppes.webp`, `Une enveloppe de ${name} t’attend.`,
      `<p class="card-text" style="margin-bottom:10px;">« ${esc(n.item.text)} »</p>`,
      `<button class="btn" data-news-env="${esc(n.item.id)}">Ouvrir l’enveloppe</button>`);
  }
  if (n.type === 'gratitude') {
    return card('card-ochre', `${IMG}/jardin-bouquet.webp`, 'Un petit mot pour toi.',
      `<p class="card-text" style="margin-bottom:${n.items.length > 1 ? 2 : 10}px; white-space:pre-line;">${esc(previewOf(n.items[0]))}</p>${more(n.items.length, 'mots doux')}`,
      `<button class="btn" data-news-go="bocal">Lire</button>`);
  }
  if (n.type === 'share') {
    const cat = n.items[0].kind === 'story' ? 'histoires' : 'mots';
    return card('card-sage', `${ILLU}/partage-lettre.webp`, `${name} a quelque chose à te raconter.`,
      `<p class="card-text" style="margin-bottom:${n.items.length > 1 ? 2 : 10}px; white-space:pre-line;">${esc(previewOf(n.items[0]))}</p>${more(n.items.length, 'partages')}`,
      `<button class="btn" data-news-go="${cat}">Lire dans Notre histoire</button>`);
  }
  if (n.type === 'univers') {
    const c = (k) => n.items.filter((d) => d.kind === k).length;
    const parts = [
      c('need') && (c('need') > 1 ? `${c('need')} besoins essentiels` : 'Un besoin essentiel'),
      c('pref') && (c('pref') > 1 ? `${c('pref')} choses qui le ou la touchent` : 'Une chose qui le ou la touche'),
      c('quiz') && 'Ses familles de connexion',
      c('decouverte') && (c('decouverte') > 1 ? `${c('decouverte')} découvertes` : 'Une découverte')
    ].filter(Boolean);
    const firstNeed = n.items.find((d) => d.kind === 'need');
    return card('card-sage', `${IMG}/deux-arbres.webp`, `${name} t’a partagé un peu de son univers.`,
      `${firstNeed ? `<p class="card-text" style="margin-bottom:2px;"><strong>${esc(firstNeed.title)}</strong></p>` : ''}
       <p class="helper-note" style="margin-bottom:10px;">${esc(parts.join(' · '))}</p>`,
      `<button class="btn" data-news-univers="1">Découvrir</button>`);
  }
  if (n.type === 'quiz-invite') {
    return card('card-sage', `${IMG}/jardin-oiseaux.webp`, `${name} te propose un quiz à deux.`,
      `<p class="card-text" style="margin-bottom:2px;"><strong>${esc(n.item.title || 'Un quiz')}</strong></p>
       <p class="helper-note" style="margin-bottom:10px;">Vos réponses restent cachées jusqu’à ce que vous acceptiez tous les deux de les découvrir. Aucune obligation.</p>`,
      `<button class="btn" data-news-quiz="${esc(n.item.id)}" data-news-key="${esc(n.key)}">Voir</button>
       <button class="link-btn" data-news-seen="${esc(n.key)}" data-ts="${n.item.createdAt || Date.now()}">Plus tard</button>`);
  }
  if (n.type === 'quiz-reveal') {
    return card('card-sage', `${IMG}/deux-arbres.webp`, 'Vos réponses au quiz sont prêtes à être découvertes.',
      `<p class="card-text" style="margin-bottom:10px;"><strong>${esc(n.item.title || 'Quiz à deux')}</strong></p>`,
      `<button class="btn" data-news-quiz="${esc(n.item.id)}" data-news-key="${esc(n.key)}" data-ts="${n.item.revealedAt || Date.now()}">Découvrir</button>`);
  }
  if (n.type === 'envie') {
    return card('card-ochre', `${IMG}/nav-sentier.webp`, `${name} te propose une envie pour plus tard.`,
      `<p class="card-text" style="margin-bottom:${n.items.length > 1 ? 2 : 10}px;"><strong>${esc(n.items[0].title)}</strong></p>${more(n.items.length, 'envies')}`,
      `<button class="btn" data-news-envies="1">Voir dans le Jardin</button>`);
  }
  if (n.type === 'meteo') {
    const pm = n.item;
    const ws = (pm.weathers || []).map((id) => WEATHER_OPTIONS.find((w) => w.id === id)).filter(Boolean);
    const needs = (pm.needs || []).map((id) => NEED_OPTIONS.find((x) => x.id === id)?.label).filter(Boolean);
    return card('card-sage', ws[0]?.img || `${METEO}/fenetre-ciel.webp`, `${name} a partagé sa météo intérieure.`,
      `<p class="card-text" style="margin-bottom:2px;">${ws.length ? esc(ws.map((w) => w.label).join(' + ')) : ''}${pm.updatedAt ? ` <span class="meteo-time">${esc(formatWhen(pm.updatedAt))}</span>` : ''}</p>
       ${needs.length ? `<p class="helper-note" style="margin-bottom:2px;">${esc(needs.join(' • '))}</p>` : ''}
       ${pm.note ? `<p class="card-text" style="margin-bottom:10px; font-style:italic;">« ${esc(pm.note)} »</p>` : '<div style="height:8px"></div>'}`,
      `<button class="btn" data-news-meteo="${esc(n.key)}" data-ts="${pm.updatedAt || Date.now()}">Bien reçu</button>`);
  }
  return '';
}

export async function renderAccueil(container, { navigate }) {
  const user = getCurrentUser();
  const meteo = loadMeteo();
  const { item: insp, hidden: inspHidden } = await getTodayInspiration({ needs: meteo.needs });
  const [mat, pool] = await Promise.all([loadData('materiel').catch(() => null), loadInspirations()]);
  const rerender = () => renderAccueil(container, { navigate });
  lastRerender = rerender;

  const partner = getPartner();
  const linked = isLinked();
  const pm = partnerMeteo();
  const showPartnerPill = pm && partner && !partnerMeteoIsNew();
  const pmChosen = pm ? (pm.weathers || []).map((id) => WEATHER_OPTIONS.find((w) => w.id === id)).filter(Boolean) : [];
  const pmNeeds = pm ? (pm.needs || []).map((id) => NEED_OPTIONS.find((n) => n.id === id)?.label).filter(Boolean) : [];
  const news = nouveautes();

  const chosen = meteo.weathers.map((id) => WEATHER_OPTIONS.find((w) => w.id === id)).filter(Boolean);
  const needSummary = meteo.needs.slice(0, 2)
    .map((id) => NEED_OPTIONS.find((n) => n.id === id)?.label).filter(Boolean).join(' • ');

  const inspArt = insp && INSPIRATION_ART[insp.bucket];
  const modes = insp ? availableModes(insp) : [];
  const choosing = !!insp && chooserFor === insp.id;
  const isTempted = !!insp && tempted?.id === insp.id;
  const saved = insp && isBookmarked(insp.id);
  const kind = SHARE_KINDS.find((k) => k.id === composer.kind);
  const hasMedia = !!(composer.photo || composer.audio);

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

    ${showPartnerPill ? `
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

    ${news.map(nouveauteHTML).join('')}

    ${!insp ? '' : inspHidden ? `
      <div class="card card-sage inspiration-quiet">
        <p class="card-text" style="margin:0;">L'inspiration du jour est mise de côté. Aucune pression.</p>
        <button id="btn-insp-show" class="link-btn">La revoir</button>
      </div>
    ` : `
      <div class="card card-sage${inspArt ? ' card-hero card-hero--top' : ''}" id="inspiration-card">
        ${inspArt ? `<img src="${inspArt}" alt="" class="hero-art deco-art${inspArt.includes('/illustrations/') ? '' : ' art-on-white'}" width="240" height="240" decoding="async" />` : ''}
        <div class="hero-text">
          <div class="card-kicker">Une inspiration pour aujourd'hui${insp.timeMax ? ` · ${esc(insp.timeMax)} min` : ''}</div>
          <h2 class="card-title">${esc(insp.title)}</h2>
          <p class="card-text">${esc(insp.text)}</p>
        </div>
        ${choosing || isTempted ? materialHTML(insp, mat, pool) : ''}
        ${choosing ? `
          <div class="choice-block">
            <p class="choice-heading">${modes.some((m) => SHARE_MODES.has(m)) ? 'Comment as-tu envie de le partager?' : 'Comment as-tu envie de le vivre?'}</p>
            <div class="choice-list">
              ${modes.map((m) => {
                const [label, sub] = modeInfo(m, { ...insp, hasMaterial: !!mat?.map?.[insp.id] }, partner?.name);
                return `
                <button type="button" class="choice-option" data-mode="${m}">
                  <span class="choice-icon">${svgIcon(m)}</span>
                  <span class="choice-text"><strong>${esc(label)}</strong><span>${esc(sub)}</span></span>
                  <span class="choice-chev" aria-hidden="true">›</span>
                </button>`;
              }).join('')}
            </div>
            <div class="inspiration-links">
              <button id="btn-insp-save" class="link-btn" aria-pressed="${saved}">${saved ? 'Gardée pour plus tard ✓' : 'Garder pour plus tard'}</button>
              <button id="btn-choice-back" class="link-btn">Retour</button>
            </div>
          </div>
        ` : `
          ${isTempted ? `
            <p class="inspiration-note">${mat?.map?.[insp.id] && tempted.mode === 'moment' ? 'Belle idée. Tout est là pour le vivre ensemble, quand ça vous tente. Rien à cocher.' : tempted.mode === 'vive'
              ? 'Belle idée. Parles-en à ta façon, quand le moment s’y prête. Rien à cocher, rien n’est enregistré.'
              : 'Belle idée. Rien à cocher : vis-la à ta façon, si le moment s’y prête. Tu peux aussi la garder pour plus tard.'}</p>
          ` : ''}
          <div class="btn-row one-line">
            ${isTempted ? '' : '<button id="btn-insp-go" class="btn btn-primary">Ça me tente</button>'}
            <button id="btn-insp-save" class="btn ${saved ? 'is-done' : ''}" aria-pressed="${saved}" aria-label="${saved ? 'Gardée pour plus tard' : 'Garder pour plus tard'}">${saved ? 'Gardée ✓' : 'Garder'}</button>
            <button id="btn-insp-other" class="btn">Autre idée</button>
          </div>
          <div class="inspiration-links">
            <button id="btn-insp-later" class="link-btn">Pas maintenant</button>
            <button id="btn-envies" class="link-btn">Mes envies pour plus tard</button>
          </div>
        `}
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
        <textarea id="daily-note-text" class="text-input" rows="4" placeholder="${esc(hasMedia ? 'Quelques mots pour accompagner (facultatif)…' : kind ? kind.hint : 'Écris ce que tu veux, comme ça vient…')}">${esc(composer.draft || '')}</textarea>

        ${canUploadMedia() ? `
          <div class="media-block">
            ${composer.photo ? `
              <div class="media-preview">
                <img src="${composer.photo.url}" alt="Photo choisie" class="share-photo" />
                <button type="button" class="link-btn" id="btn-photo-remove">Retirer la photo</button>
              </div>` : ''}
            ${composer.recording ? `
              <div class="rec-live" role="status">
                <span class="rec-dot" aria-hidden="true"></span>
                <span><span id="rec-time">0:00</span> / ${fmtDur(MAX_VOICE_SECONDS)}</span>
                <button type="button" class="btn btn-primary" id="btn-rec-stop">Arrêter</button>
                <button type="button" class="link-btn" id="btn-rec-cancel">Annuler</button>
              </div>` : composer.audio ? `
              <div class="media-preview">
                <audio controls src="${composer.audio.url}"></audio>
                <span class="helper-note">${fmtDur(composer.audio.seconds)}</span>
                <button type="button" class="link-btn" id="btn-audio-redo">Refaire</button>
                <button type="button" class="link-btn" id="btn-audio-remove">Retirer</button>
              </div>` : ''}
            ${!composer.photo || (!composer.audio && !composer.recording) ? `
              <div class="btn-row media-row">
                ${!composer.photo ? `<button type="button" class="btn media-btn${composer.focus === 'photo' ? ' is-focus' : ''}" id="btn-add-photo">${svgIcon('photo')} Photo</button>` : ''}
                ${!composer.audio && !composer.recording && voiceSupported() ? `<button type="button" class="btn media-btn${composer.focus === 'vocal' ? ' is-focus' : ''}" id="btn-rec">${svgIcon('vocal')} Vocal <span class="helper-note">(3 min max)</span></button>` : ''}
              </div>` : ''}
          </div>` : ''}

        ${(hasMedia || composer.recording) && !linked ? `
          <p class="helper-note">Pour l’instant, gardé pour toi seule ou seul : vos comptes ne sont pas encore reliés. Ensuite, les photos et les vocaux seront partagés avec ton partenaire.</p>
        ` : hasMedia || composer.recording ? `
          <p class="helper-note">Les photos et les vocaux sont partagés avec ${esc(partner?.name || 'ton partenaire')} et rangés dans Notre histoire. Aucune réponse attendue.</p>
        ` : `
          <div class="visibility-choice" role="radiogroup" aria-label="Qui pourra le voir">
            <label><input type="radio" name="vis" value="moi" ${!composer.shared ? 'checked' : ''} /> Garder pour moi</label>
            <label><input type="radio" name="vis" value="partage" ${composer.shared ? 'checked' : ''} /> Partager avec mon partenaire</label>
          </div>
          <p class="helper-note">${composer.shared
            ? 'Ton partenaire pourra le lire dans Notre histoire. Aucun accusé de lecture, aucune réponse attendue.'
            : 'Visible par toi seulement, dans Notre histoire. Tu pourras choisir de le partager plus tard.'}</p>
        `}
        <div class="btn-row">
          <button id="btn-save-daily-note" class="btn btn-primary" ${composer.recording ? 'disabled' : ''}>${(hasMedia && linked) || (!hasMedia && composer.shared) ? 'Partager' : 'Garder'}</button>
          <button id="btn-cancel-note" class="btn">Annuler</button>
        </div>
      `}
    </div>

    <h3 class="section-heading">Cultiver notre lien</h3>
    <p class="helper-note section-sub">Trouver une occasion de connexion, selon ce que tu as envie de vivre.</p>
    <div class="intent-grid">
      <button class="intent-tile intent-sage intent-tile-img" data-go="attentions">
        <img src="${IMG}/jardin-bouquet.webp" alt="" class="intent-thumb" />
        <span>Une attention pour toi</span>
      </button>
      <button class="intent-tile intent-ochre intent-tile-img" data-go="moments">
        <img src="${IMG}/famille-tem.webp" alt="" class="intent-thumb" />
        <span>Passer un moment</span>
      </button>
      <button class="intent-tile intent-slate intent-tile-img" data-go="univers">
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

  /* ----- Nouveautés ----- */
  container.querySelectorAll('[data-inv-yes],[data-inv-later]').forEach((btn) => btn.addEventListener('click', async () => {
    const yes = !!btn.dataset.invYes;
    btn.disabled = true;
    try {
      await answerInvite(btn.dataset.invYes || btn.dataset.invLater, yes ? 'oui' : 'plus_tard');
      toast(yes ? 'Avec plaisir, c’est noté ♥' : 'C’est noté. Aucune pression.');
    } catch { toast('La réponse n’a pas pu être envoyée. Réessaie dans un moment.'); btn.disabled = false; }
  }));
  container.querySelectorAll('[data-news-env]').forEach((btn) => btn.addEventListener('click', () => {
    focusEnvelope(btn.dataset.newsEnv);
    navigate('enveloppes');
  }));
  container.querySelectorAll('[data-news-go]').forEach((btn) => btn.addEventListener('click', () => {
    setSouvenirsCategory(btn.dataset.newsGo);
    navigate('souvenirs');
  }));
  container.querySelectorAll('[data-news-univers]').forEach((btn) => btn.addEventListener('click', () => {
    setUniversIntent('ton-univers');
    navigate('univers');
  }));
  container.querySelectorAll('[data-news-quiz]').forEach((btn) => btn.addEventListener('click', () => {
    markSeen({ [btn.dataset.newsKey]: Number(btn.dataset.ts) || Date.now() });
    location.hash = `#quiz/x-${btn.dataset.newsQuiz}`;
  }));
  container.querySelectorAll('[data-news-seen]').forEach((btn) => btn.addEventListener('click', () => {
    markSeen({ [btn.dataset.newsSeen]: Number(btn.dataset.ts) || Date.now() });
    rerender();
  }));
  container.querySelectorAll('[data-news-envies]').forEach((btn) => btn.addEventListener('click', () => { location.hash = '#jardin/envies'; }));
  container.querySelectorAll('[data-news-meteo]').forEach((btn) => btn.addEventListener('click', () => {
    markSeen({ [btn.dataset.newsMeteo]: Number(btn.dataset.ts) });
    rerender();
  }));

  /* ----- Inspiration ----- */
  $('#btn-insp-go')?.addEventListener('click', () => {
    if (modes.length === 1) return runMode(insp, modes[0]);
    chooserFor = insp.id;
    tempted = null;
    rerender();
  });
  container.querySelectorAll('[data-mode]').forEach((btn) => btn.addEventListener('click', () => runMode(insp, btn.dataset.mode)));
  $('#btn-choice-back')?.addEventListener('click', () => { chooserFor = null; rerender(); });
  $('#btn-other-question')?.addEventListener('click', () => { pickQuestion(mat, insp.id, chosenQuestion[insp.id]); rerender(); });
  $('#btn-insp-save')?.addEventListener('click', () => {
    if (isBookmarked(insp.id)) {
      removeBookmark(insp.id);
      toast('Idée retirée de tes envies.');
    } else {
      addBookmark(insp, chosenQuestion[insp.id] && mat?.map?.[insp.id]?.questions ? { questionId: chosenQuestion[insp.id] } : {});
      toast('Idée gardée.', { action: 'Retirer', onAction: () => { removeBookmark(insp.id); rerender(); } });
    }
    rerender();
  });
  $('#btn-insp-other')?.addEventListener('click', async () => {
    tempted = null; chooserFor = null;
    await nextInspiration({ needs: meteo.needs, currentId: insp.id });
    rerender();
  });
  $('#btn-insp-later')?.addEventListener('click', () => { setTodayHidden(true); tempted = null; chooserFor = null; rerender(); });
  $('#btn-insp-show')?.addEventListener('click', () => { setTodayHidden(false); rerender(); });
  $('#btn-envies')?.addEventListener('click', () => openEnvies(rerender));

  function openComposer(opts = {}) {
    stopRecording(true);
    composer = freshComposer(opts);
    confirmation = null;
    chooserFor = null;
    rerender();
    requestAnimationFrame(() => {
      document.querySelector('#share-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      if (!opts.focus) document.querySelector('#daily-note-text')?.focus({ preventScroll: true });
    });
  }

  function runMode(item, mode) {
    // Classement proposé; « libre » = Écrire librement (la personne peut toujours en choisir un).
    const shareKind = ['aime', 'journee', 'garder'].includes(item.shareKind) ? item.shareKind : null;
    if (mode === 'vive' || mode === 'moment') { tempted = { id: item.id, mode }; chooserFor = null; return rerender(); }
    // Rien n'est envoyé : le brouillon reste privé et le partage est un choix explicite.
    if (mode === 'ecrit') return openComposer({ kind: shareKind, prompt: item.text, shared: false });
    if (mode === 'vocal') return openComposer({ kind: shareKind, prompt: item.text, shared: true, focus: 'vocal' });
    if (mode === 'photo') {
      // L'appareil photo ou la galerie s'ouvre tout de suite, dans le même geste.
      pickPhoto((photo) => { composer.photo = photo; rerender(); });
      return openComposer({ kind: shareKind, prompt: item.text, shared: true, focus: 'photo' });
    }
    if (mode === 'reflexion') return openComposer({ kind: null, prompt: item.text, shared: false });
    if (mode === 'meteo') {
      chooserFor = null; meteoOpen = true; rerender();
      requestAnimationFrame(() => document.querySelector('#meteo-editor')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
      return;
    }
    if (mode === 'univers') {
      chooserFor = null;
      setUniversIntent(item.needsSharedUnivers ? 'ton-univers' : item.univers === 'besoins' ? 'besoins' : undefined);
      return navigate('univers');
    }
    if (mode === 'inviter') return openInvite({ ...item, detail: materialForInvite(item, mat) }, rerender);
    if (mode === 'quiz') { chooserFor = null; location.hash = `#quiz/${item.quizId}`; return; } // ouvre le quiz exact
    if (mode === 'enveloppe') {
      chooserFor = null;
      // Enveloppe suggérée par l'appli : la question de la banque. Sinon : la question de l'inspiration elle-même.
      if (item.envId) focusEnvelope(item.envId);
      else if (item.envelopeText) focusEnvelope({ inspirationId: item.id, text: item.envelopeText });
      return navigate('enveloppes');
    }
    tempted = { id: item.id, mode: 'moment' };
    rerender();
  }

  /* ----- Partage ----- */
  const keepDraft = () => { if (composer.open) composer.draft = $('#daily-note-text')?.value || ''; };

  $('#btn-open-note')?.addEventListener('click', () => openComposer({ shared: false }));
  $('#btn-see-histoire')?.addEventListener('click', () => {
    setSouvenirsCategory(SHARE_KINDS.find((k) => k.id === confirmation?.kind)?.histoire || 'mots');
    navigate('souvenirs');
  });
  $('#btn-cancel-note')?.addEventListener('click', () => { stopRecording(true); composer = { open: false }; rerender(); });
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

  // Photo
  $('#btn-add-photo')?.addEventListener('click', () => {
    keepDraft();
    pickPhoto((photo) => { composer.photo = photo; rerender(); });
  });
  $('#btn-photo-remove')?.addEventListener('click', () => { keepDraft(); composer.photo = null; rerender(); });


  // Vocal
  const startRecording = async () => {
    keepDraft();
    recorder = createRecorder({
      onTick: (s) => { const el = document.querySelector('#rec-time'); if (el) el.textContent = fmtDur(s); },
      onAutoStop: (r) => { finishRecording(r); toast('Trois minutes : l’enregistrement s’est arrêté.'); }
    });
    try {
      await recorder.start();
      composer.recording = true;
      composer.audio = null;
      rerender();
    } catch {
      recorder = null;
      toast('Le micro n’est pas accessible. Vérifie l’autorisation du micro pour cette appli.');
    }
  };
  function finishRecording(r) {
    recorder = null;
    composer.recording = false;
    if (r?.blob?.size) composer.audio = { blob: r.blob, seconds: r.seconds, url: URL.createObjectURL(r.blob) };
    rerender();
  }
  $('#btn-rec')?.addEventListener('click', startRecording);
  $('#btn-audio-redo')?.addEventListener('click', startRecording);
  $('#btn-rec-stop')?.addEventListener('click', async () => { keepDraft(); finishRecording(await recorder?.stop()); });
  $('#btn-rec-cancel')?.addEventListener('click', () => { keepDraft(); stopRecording(true); rerender(); });
  $('#btn-audio-remove')?.addEventListener('click', () => { keepDraft(); composer.audio = null; rerender(); });

  $('#btn-save-daily-note')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const text = $('#daily-note-text')?.value?.trim() || '';
    const withMedia = !!(composer.photo || composer.audio);
    if (!text && !withMedia) { $('#daily-note-text')?.focus(); toast('Écris quelques mots d’abord.'); return; }
    const shared = withMedia ? isLinked() : !!composer.shared;
    const prefix = composer.kind === 'aime' ? 'grat' : composer.kind === 'garder' ? 'story' : 'note';
    const id = `${prefix}-${Date.now()}`;
    const media = {};
    if (withMedia) {
      keepDraft();
      btn.disabled = true;
      btn.textContent = 'Envoi…';
      try {
        if (composer.photo) {
          const r = await uploadMedia(composer.photo.blob, { kind: 'photo', itemId: id });
          media.photoUrl = r.url; media.photoPath = r.path;
        }
        if (composer.audio) {
          const r = await uploadMedia(composer.audio.blob, { kind: 'vocal', itemId: id });
          media.audioUrl = r.url; media.audioPath = r.path; media.audioDur = composer.audio.seconds;
        }
      } catch (err) {
        console.warn(err);
        toast('L’envoi n’a pas fonctionné. Vérifie ta connexion et réessaie.', { duration: 5000 });
        btn.disabled = false;
        btn.textContent = isLinked() ? 'Partager' : 'Garder';
        return;
      }
    }
    const stamp = { date: todayFr(), shared, ...media };
    if (composer.kind === 'aime') {
      const list = loadGratitudes();
      list.unshift({ id, text, ...stamp });
      saveGratitudes(list);
    } else if (composer.kind === 'garder') {
      const list = loadJSON(STORIES_KEY, []);
      list.unshift({ id, text, ...stamp });
      saveJSON(STORIES_KEY, list);
    } else {
      const tagLabel = NOTE_TAGS.find((t) => t.id === composer.tag)?.label
        || (composer.kind === 'journee' ? 'Un morceau de ma journée' : 'Juste comme ça');
      const notes = loadJSON(DAILY_NOTES_KEY, []);
      notes.unshift({ id, tag: tagLabel, text, ...stamp, hearted: false, reply: '' });
      saveJSON(DAILY_NOTES_KEY, notes);
    }
    confirmation = { kind: composer.kind || 'journee', shared };
    composer = { open: false };
    rerender();
  });

  // Si on arrive par « Avec ma voix », le bouton Vocal est mis en avant.
  if (composer.open && composer.focus) {
    requestAnimationFrame(() => document.querySelector(composer.focus === 'vocal' ? '#btn-rec' : '#btn-add-photo')?.focus({ preventScroll: true }));
  }

  /* ----- Cultiver notre lien ----- */
  container.querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => {
    if (el.dataset.go === 'souvenirs') setSouvenirsCategory('tous');
    if (el.dataset.go === 'univers') setUniversIntent('mon');
    navigate(el.dataset.go);
  }));

  if (scrollToShare && composer.open) {
    scrollToShare = false;
    requestAnimationFrame(() => document.querySelector('#share-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }

  // Arrivée depuis « Ça me tente » ailleurs dans l'appli : on montre l'idée et ses choix.
  if (choosing && justTried) {
    justTried = false;
    requestAnimationFrame(() => document.querySelector('#inspiration-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }
}

function stopRecording(discard) {
  if (recorder) { discard ? recorder.cancel() : recorder.stop(); recorder = null; }
  if (composer.open) composer.recording = false;
}

/* ---------- Inviter à un moment à deux ---------- */
const WHEN_OPTIONS = ['Maintenant', 'Ce soir', 'Cette fin de semaine', 'Quand ça te va'];

export function openInvite(item, rerender) {
  document.querySelector('.sheet-backdrop')?.remove();
  const partner = getPartner();
  let when = 'Quand ça te va';
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  const draw = () => {
    wrap.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Proposer un moment à deux">
        <div class="card-kicker">Un moment à deux</div>
        <h2 class="card-title">${esc(item.title)}</h2>
        <p class="card-text">${esc(item.text)}</p>
        ${item.detail ? `<p class="card-text invite-detail">${esc(item.detail)}</p>` : ''}
        <label class="field-label">Quand?</label>
        <div class="chips-wrap">
          ${WHEN_OPTIONS.map((w) => `<button type="button" class="chip ${w === when ? 'selected' : ''}" data-when="${esc(w)}" aria-pressed="${w === when}">${esc(w)}</button>`).join('')}
        </div>
        <label class="field-label" for="invite-note">Un petit mot <span class="helper-note">(facultatif)</span></label>
        <input id="invite-note" class="text-input" type="text" maxlength="300" placeholder="Ex. Ça me ferait plaisir de prendre ce moment avec toi." />
        <p class="helper-note">${esc(partner?.name || 'Ton partenaire')} pourra répondre « Avec plaisir » ou « Une autre fois ». Aucune obligation.</p>
        <div class="btn-row" style="margin-top:12px;">
          <button class="btn btn-primary" id="btn-send-invite">Envoyer l’invitation</button>
          <button class="btn" id="btn-cancel-invite">Annuler</button>
        </div>
      </div>`;
    const note = wrap.querySelector('#invite-note');
    wrap.querySelectorAll('[data-when]').forEach((b) => b.addEventListener('click', () => {
      const keep = note.value; when = b.dataset.when; draw(); wrap.querySelector('#invite-note').value = keep;
    }));
    wrap.querySelector('#btn-cancel-invite').addEventListener('click', () => wrap.remove());
    wrap.querySelector('#btn-send-invite').addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      try {
        await sendInvite({ inspirationId: item.id, title: item.title, text: item.text, detail: item.detail || '', when, note: wrap.querySelector('#invite-note').value.trim() });
        wrap.remove();
        chooserFor = null;
        tempted = null;
        toast(`Invitation envoyée à ${partner?.name || 'ton partenaire'} ♥`);
        rerender();
      } catch {
        e.currentTarget.disabled = false;
        toast('L’invitation n’a pas pu partir. Réessaie dans un moment.');
      }
    });
  };
  draw();
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.appendChild(wrap);
}

/* ---------- Mes envies pour plus tard : liste privée, sans échéance ni compteur ---------- */
export async function openEnvies(rerender) {
  document.querySelector('.sheet-backdrop')?.remove();
  const pool = await loadInspirations();
  const mat = await loadData('materiel').catch(() => null);
  const list = loadBookmarks();
  const partner = getPartner();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Mes envies pour plus tard">
      <h2 class="card-title">Mes envies pour plus tard</h2>
      <p class="helper-note" style="margin-bottom:12px;">Visible par toi seulement. Aucune échéance : reprends une idée quand ça te tente.</p>
      <div class="envies-list">
        ${list.length ? list.map((b) => {
          const item = b.custom ? null : pool.find((i) => i.id === b.id);
          return `
            <div class="envie-item">
              ${b.custom
                ? `<p class="envie-family">${esc(b.title || 'Mon envie')}</p>${b.prompt ? `<p class="helper-note">${esc(b.prompt)}</p>` : ''}<p class="envie-text">${esc(b.text)}</p>`
                : item
                  ? `<p class="envie-family">${esc(item.title || item.familyLabel)}</p><p class="envie-text">${esc(item.text)}</p>${b.questionId && mat ? `<p class="helper-note">Question gardée : « ${esc(mat.questions.find((q) => q.id === b.questionId)?.text || '')} »</p>` : ''}`
                  : `<p class="envie-text helper-note">Cette idée n'est plus disponible.</p>`}
              ${b.shared ? `<p class="helper-note envie-shared">Proposée à ${esc(partner?.name || 'ton partenaire')} ✓</p>` : ''}
              <div class="btn-row">
                ${item ? `<button class="btn" data-envie-open="${esc(b.id)}">Revoir</button>` : ''}
                ${isLinked() && (item || b.custom) ? (b.shared
                  ? `<button class="btn" data-envie-unshare="${esc(b.id)}">Ne plus proposer</button>`
                  : `<button class="btn" data-envie-share="${esc(b.id)}">J’aimerais te proposer cette idée</button>`) : ''}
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
  wrap.querySelectorAll('[data-envie-unshare]').forEach((btn) => btn.addEventListener('click', () => {
    setEnvieShared(btn.dataset.envieUnshare, false);
    toast('Ce n’est plus proposé. Ce qui a déjà été vu ne peut pas être effacé.');
    close(); openEnvies(rerender);
  }));
  wrap.querySelectorAll('[data-envie-share]').forEach((btn) => btn.addEventListener('click', () => {
    const b = list.find((x) => x.id === btn.dataset.envieShare);
    const item = b && !b.custom ? pool.find((i) => i.id === b.id) : null;
    if (!b) return;
    close();
    proposeEnvie({
      id: b.id,
      title: b.custom ? (b.title || 'Une envie') : (item.title || item.familyLabel),
      text: b.custom ? b.text : item.text,
      category: b.custom ? (b.category || 'reve') : (item.gardenKind || (item.type === 'quiz' ? 'quiz' : 'inspiration'))
    }, () => openEnvies(rerender));
  }));
  wrap.querySelectorAll('[data-envie-open]').forEach((btn) => btn.addEventListener('click', () => {
    const saved = list.find((b) => b.id === btn.dataset.envieOpen);
    const target = pool.find((i) => i.id === saved?.id);
    if (target?.route) { close(); location.hash = target.route; return; } // quiz ou idée du Jardin : là où elle vit
    if (saved?.questionId) chosenQuestion[saved.id] = saved.questionId; // la question réellement choisie revient
    showInspiration(btn.dataset.envieOpen);
    tempted = null; chooserFor = null;
    close(); rerender();
    requestAnimationFrame(() => document.querySelector('#inspiration-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }));
  wrap.querySelector('button')?.focus();
}

/* ---------- v19 — « J'aimerais te proposer cette idée » : prévisualisation, puis envoi explicite ---------- */
export function proposeEnvie(env, after) {
  document.querySelector('.sheet-backdrop')?.remove();
  const partner = getPartner();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Proposer une envie">
      <div class="card-kicker">Ce que ${esc(partner?.name || 'ton partenaire')} verra</div>
      <h2 class="card-title">${esc(env.title)}</h2>
      <p class="card-text">${esc(env.text)}</p>
      <label class="field-label" for="envie-note">Un petit mot <span class="helper-note">(facultatif)</span></label>
      <input id="envie-note" class="text-input" type="text" maxlength="300" placeholder="Ex. Ça me tenterait, un jour." />
      <p class="helper-note">L’idée rejoint « Nos envies pour plus tard » dans le Jardin. Ce n’est ni une demande ni un engagement; ${esc(partner?.name || 'l’autre')} peut l’accueillir, ajouter une nuance, ou ne rien faire. Tu peux la retirer en tout temps.</p>
      <div class="btn-row">
        <button class="btn btn-primary" id="envie-send">Proposer</button>
        <button class="btn" id="envie-cancel">Annuler</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  wrap.querySelector('#envie-cancel').addEventListener('click', () => { close(); after?.(); });
  wrap.querySelector('#envie-send').addEventListener('click', () => {
    if (!isBookmarked(env.id) && !String(env.id).startsWith('ENVIE-')) addBookmark({ id: env.id });
    setEnvieShared(env.id, true, { title: env.title, text: env.text, category: env.category, note: wrap.querySelector('#envie-note').value.trim() });
    close();
    toast(`Proposée à ${partner?.name || 'ton partenaire'}.`);
    after?.();
  });
}
