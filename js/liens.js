/*
 * Cultiver notre lien — deux accès rapides vers les banques existantes (aucune donnée dupliquée) :
 *  - « Une attention pour toi » : les 80 petits gestes (data/gestes.json)
 *  - « Passer un moment »       : les 40 activités à deux (data/activites.json)
 * Ordre de présentation selon ce que l'autre a choisi de partager (cartes, familles du quiz, besoins,
 * « ce qui me ferait du bien » de sa météo partagée). Jamais une obligation ni un consentement.
 * « Ça me tente » réutilise le choix de suite de l'inspiration du jour (Aujourd'hui).
 */
import { esc, loadJSON, saveJSON, loadData } from './utils.js';
import { loadInspirations, partnerProfile, scoreForPartner, familyContext, isBookmarked, addBookmark, removeBookmark } from './suggestions.js';
import { isLinked, getPartner } from './sync.js';
import { tryIdea } from './accueil.js';
import { FAMILIES } from './quiz.js';

const IMG = './assets/images';
const NEED_LABELS = {
  me_deposer: 'Se déposer', calme: 'Un peu de calme', jaser: 'Jaser', rire_ensemble: 'Rire ensemble', du_soutien: 'Du soutien',
  un_calin: 'Un câlin', bouger: 'Bouger', etre_seul: 'Être seul(e)', cote_a_cote: 'Du temps côte à côte', ne_rien_decider: 'Ne rien décider',
  initiative: 'Que tu prennes une initiative', moment_apres_dodo: 'Un moment après le dodo', relais: 'Disponible pour prendre le relais', legerete: 'De la légèreté'
};

/** Ordre du jour stable (pas de mélange à chaque affichage), renouvelé chaque jour et par « D'autres idées ». */
const SHUFFLE_KEY = 'nous_deux_liens_melange';
function seedFor(screen) {
  const s = loadJSON(SHUFFLE_KEY, {});
  const today = new Date().toLocaleDateString('fr-CA');
  if (s[screen]?.date !== today) { s[screen] = { date: today, n: 0 }; saveJSON(SHUFFLE_KEY, s); }
  return `${today}:${s[screen].n}`;
}
const hash = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

/** Classe des idées : pertinence pour l'autre d'abord, puis un ordre du jour stable. */
export function rankIdeas(items, screen, partnerName) {
  const profile = partnerProfile();
  const seed = seedFor(screen);
  return items
    .map((it) => ({ it, ...scoreForPartner(it, profile, partnerName), r: hash(seed + it.id) }))
    .sort((a, b) => (b.score - a.score) || (a.r - b.r));
}

function partnerContextHTML(profile, pName) {
  if (!isLinked()) {
    return `<div class="card"><p class="card-text" style="margin:0;">Reliez vos comptes (bouton rond) pour que ces idées s’ajustent à ce que l’autre choisit de vous partager.</p></div>`;
  }
  if (!profile.any) {
    return `<p class="helper-note">Quand ${esc(pName)} partagera un peu de son univers ou sa météo, ces idées s’ajusteront doucement.</p>`;
  }
  const bits = [];
  if (profile.meteoNeeds.length) bits.push(`Aujourd’hui, ${esc(pName)} a partagé : ${esc(profile.meteoNeeds.map((n) => NEED_LABELS[n] || n).join(' · '))}.`);
  if (profile.quizTop.size) bits.push(`Ses familles de connexion : ${esc([...profile.quizTop].map((f) => FAMILIES[f] || f).join(' · '))}.`);
  return `
    <div class="card card-sage">
      <div class="card-kicker">D’après ce que ${esc(pName)} a choisi de partager</div>
      ${bits.map((b) => `<p class="card-text" style="margin-bottom:4px;">${b}</p>`).join('')}
      ${profile.solo ? `<p class="card-text" style="margin-bottom:4px;">${esc(pName)} a besoin d’être seul(e) : les attentions discrètes passent d’abord. Une invitation peut attendre.</p>` : ''}
      <p class="helper-note" style="margin:6px 0 0;">Des pistes, jamais des obligations. Une préférence ne vaut pas accord pour un geste.</p>
    </div>`;
}

/** Petit repère : cette idée vient avec une question ou un jeu prêt à vivre (détail dans « Ça me tente »). */
let MAT = null;
const readyHint = (it) => {
  const m = MAT?.map?.[it.id];
  if (!m) return '';
  if (m.questions) return '🎲 Une question à deviner, prête à vivre';
  const g = m.games?.[0] && MAT.games.find((x) => x.id === m.games[0].id);
  if (g) return `🎲 ${g.title} · ${g.duration}`;
  if (m.example || m.activities) return '💡 Avec des exemples concrets';
  return '';
};

const ideaCard = ({ it, reasons }, { meta = '' } = {}) => `
  <div class="card idea-card">
    ${it.title && it.type !== 'activity' ? `<h2 class="card-title">${esc(it.title)}</h2>` : ''}
    <p class="card-text">${esc(it.text)}</p>
    ${meta ? `<p class="helper-note idea-meta">${meta}</p>` : ''}
    ${readyHint(it) ? `<p class="helper-note idea-ready">${esc(readyHint(it))}</p>` : ''}
    ${reasons.length ? `<p class="helper-note idea-why">${esc(reasons[0])}</p>` : ''}
    <div class="btn-row">
      <button class="btn btn-primary" data-try="${esc(it.id)}">Ça me tente</button>
      <button class="btn" data-keep="${esc(it.id)}" aria-pressed="${isBookmarked(it.id)}">${isBookmarked(it.id) ? 'Gardée ✓' : 'Garder pour plus tard'}</button>
    </div>
  </div>`;

function bindIdeas(container, navigate, rerender) {
  container.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => {
    tryIdea(b.dataset.try);
    navigate('accueil');
  }));
  container.querySelectorAll('[data-keep]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.keep;
    if (isBookmarked(id)) removeBookmark(id);
    else addBookmark((await loadInspirations()).find((i) => i.id === id));
    rerender();
  }));
  container.querySelector('[data-back]')?.addEventListener('click', () => navigate('accueil'));
}

/* ======================= Une attention pour toi ======================= */
let attOffset = 0;
export async function renderAttentions(container, { navigate }) {
  const pool = await loadInspirations();
  MAT = await loadData('materiel').catch(() => null);
  const partner = getPartner();
  const pName = partner?.name || 'l’autre';
  const profile = partnerProfile();
  const gestes = pool.filter((i) => i.type === 'gesture');
  const ranked = rankIdeas(gestes, 'attentions', pName);
  // Les plus pertinentes d'abord; « D'autres idées » fait défiler les suivantes, puis revient au début.
  const start = (attOffset * 3) % Math.max(1, ranked.length);
  const top = ranked.slice(start, start + 3);
  const families = [...new Set(gestes.map((g) => g.family))];
  const rerender = () => renderAttentions(container, { navigate });

  container.innerHTML = `
    <button class="link-btn back-link" data-back>‹ Aujourd’hui</button>
    <div class="greeting-block">
      <h1 class="greeting-title">Une attention pour ${esc(partner ? partner.name : 'toi')}</h1>
      <p class="greeting-date">De petits gestes et attentions, à vivre à ta façon.</p>
    </div>
    ${partnerContextHTML(profile, pName)}

    <h3 class="section-heading">${profile.any ? `Pour ${esc(pName)}, en ce moment` : 'Quelques idées'}</h3>
    ${top.map((x) => ideaCard(x)).join('')}
    <div class="btn-row" style="justify-content:center; margin-bottom:16px;">
      <button class="btn" id="btn-more-ideas">D’autres idées</button>
    </div>

    <h3 class="section-heading">Toutes les petites attentions</h3>
    ${families.map((f) => {
      const list = ranked.filter((x) => x.it.family === f);
      return `
      <details class="card family-details">
        <summary class="family-header">
          <img src="${IMG}/famille-${f.toLowerCase()}.webp" alt="" class="family-icon" loading="lazy" />
          <span class="card-kicker" style="margin:0;">${esc(list[0]?.it.familyLabel || FAMILIES[f] || f)} · ${list.length}</span>
        </summary>
        ${list.map(({ it }) => `
          <div class="idea-row">
            <div><strong>${esc(it.title)}</strong><br /><span class="helper-note">${esc(it.text)}</span></div>
            <button class="btn" data-try="${esc(it.id)}">Ça me tente</button>
          </div>`).join('')}
      </details>`;
    }).join('')}
  `;
  bindIdeas(container, navigate, rerender);
  container.querySelector('#btn-more-ideas')?.addEventListener('click', () => {
    attOffset += 1;
    rerender();
    requestAnimationFrame(() => container.querySelector('.idea-card')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  });
}

/* ======================= Passer un moment ======================= */
const TIME_OPTIONS = [
  { id: '5', label: '5 min', max: 5 },
  { id: '15', label: '15 min', max: 15 },
  { id: '30', label: '30 min', max: 30 },
  { id: '60', label: '1 h et plus', max: Infinity }
];
// F = douce, M = moyenne, H = active (codes de la banque d'activités)
const ENERGY_OPTIONS = [
  { id: 'F', label: 'Douce', levels: ['F'] },
  { id: 'M', label: 'Moyenne', levels: ['F', 'M'] },
  { id: 'H', label: 'Active', levels: ['F', 'M', 'H'] }
];
// Contexte familial (codes childrenContext de la banque) : E1 = possible avec les enfants autour.
const FAMILY_OPTIONS = [
  { id: 'enfants', label: 'Les enfants sont là', ctx: ['E1'] },
  { id: 'nous', label: 'Juste nous deux', ctx: ['E0', 'E1', 'E2'] }
];
const ENERGY_LABEL = { F: 'Énergie douce', M: 'Énergie moyenne', H: 'Plus actif' };
const SETTING_LABEL = { L: 'Partout', M: 'À la maison', E: 'Dehors', P: 'À planifier', Q: 'Au quotidien' };
const BUDGET_LABEL = { 0: 'Gratuit', $: '$', $$: '$$' };

let filters = { time: null, energy: null, family: null };
export function setMomentFilters(f) { filters = { ...filters, ...f }; }

export async function renderMoments(container, { navigate }) {
  const pool = await loadInspirations();
  MAT = await loadData('materiel').catch(() => null);
  const partner = getPartner();
  const pName = partner?.name || 'l’autre';
  const profile = partnerProfile();
  const showFamily = familyContext();
  const rerender = () => renderMoments(container, { navigate });

  const t = TIME_OPTIONS.find((o) => o.id === filters.time);
  const e = ENERGY_OPTIONS.find((o) => o.id === filters.energy);
  const fam = showFamily ? FAMILY_OPTIONS.find((o) => o.id === filters.family) : null;
  const acts = pool.filter((i) => i.type === 'activity')
    .filter((a) => !t || (a.timeMax || a.timeMin || 0) <= t.max)
    .filter((a) => !e || e.levels.includes(a.energyLevel))
    .filter((a) => !fam || fam.ctx.includes(a.childrenContext));
  const ranked = rankIdeas(acts, 'moments', pName);

  const chips = (name, opts, cur) => opts.map((o) => `<button type="button" class="chip ${cur === o.id ? 'selected' : ''}" data-f="${name}" data-v="${o.id}" aria-pressed="${cur === o.id}">${esc(o.label)}</button>`).join('');
  const meta = (a) => [
    a.timeMax ? (a.timeMin && a.timeMin !== a.timeMax ? `${a.timeMin} à ${a.timeMax} min` : `${a.timeMax} min`) : '',
    ENERGY_LABEL[a.energyLevel], SETTING_LABEL[a.setting?.[0]], BUDGET_LABEL[a.budgetBand]
  ].filter(Boolean).map(esc).join(' · ');

  container.innerHTML = `
    <button class="link-btn back-link" data-back>‹ Aujourd’hui</button>
    <div class="greeting-block">
      <h1 class="greeting-title">Passer un moment</h1>
      <p class="greeting-date">Des activités à deux, selon le temps, l’énergie et le contexte du moment.</p>
    </div>
    ${partnerContextHTML(profile, pName)}

    <div class="card moment-filters">
      <p class="field-label">Temps disponible</p>
      <div class="chips-wrap">${chips('time', TIME_OPTIONS, filters.time)}</div>
      <p class="field-label">Énergie</p>
      <div class="chips-wrap">${chips('energy', ENERGY_OPTIONS, filters.energy)}</div>
      ${showFamily ? `<p class="field-label">Contexte</p><div class="chips-wrap">${chips('family', FAMILY_OPTIONS, filters.family)}</div>` : ''}
      ${filters.time || filters.energy || filters.family ? '<button class="link-btn" id="btn-clear-filters">Tout afficher</button>' : ''}
    </div>

    ${ranked.length ? ranked.slice(0, 12).map((x) => ideaCard(x, { meta: meta(x.it) })).join('') : `
      <div class="card"><p class="card-text" style="margin:0;">Rien ne correspond à tous ces choix. Retire un filtre pour voir d’autres idées.</p></div>`}
    ${ranked.length > 12 ? `<p class="helper-note" style="text-align:center;">${ranked.length - 12} autres idées : précise le temps ou l’énergie pour les voir.</p>` : ''}
  `;
  bindIdeas(container, navigate, rerender);
  container.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.f;
    filters[k] = filters[k] === b.dataset.v ? null : b.dataset.v;
    rerender();
  }));
  container.querySelector('#btn-clear-filters')?.addEventListener('click', () => { filters = { time: null, energy: null, family: null }; rerender(); });
}
