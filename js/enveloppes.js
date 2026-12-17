import { esc, loadData, loadJSON, saveJSON, toast, todayFr } from './utils.js';

const ANSWERS_KEY = 'nous_deux_enveloppes_reponses';
const PAGE = 5;

const AMBIANCE_LABELS = {
  leger: 'Léger',
  souvenir: 'Souvenirs',
  reconnaissance: 'Reconnaissance',
  profond_tendresse: 'Profond et tendre',
  avenir: 'Avenir'
};
const ambianceLabel = (a) => AMBIANCE_LABELS[a] || (a ? a.charAt(0).toUpperCase() + a.slice(1) : '');

let shown = PAGE;
let openId = null;
let ambiance = 'toutes';
let focusId = null;

/** Ouvre directement une enveloppe précise (depuis l'inspiration ou la nouveauté). */
export function focusEnvelope(id) {
  focusId = id;
}

export const ANSWERS_STORAGE_KEY = ANSWERS_KEY;

export async function renderEnveloppes(container) {
  const all = (await loadData('enveloppes')).filter((e) => e.status !== 'draft');
  const answers = loadJSON(ANSWERS_KEY, {});
  const ambiances = [...new Set(all.map((e) => e.ambiance).filter(Boolean))];
  if (focusId) {
    ambiance = 'toutes';
    const idx = all.findIndex((e) => e.id === focusId);
    if (idx >= 0) { shown = Math.max(PAGE, idx + 1); openId = focusId; }
  }
  const items = ambiance === 'toutes' ? all : all.filter((e) => e.ambiance === ambiance);
  const answeredCount = Object.keys(answers).length;

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Enveloppes à deux</h1>
      <p class="greeting-date">Aucune réponse n'est visible avant vos deux validations explicites.</p>
    </div>
    <div class="card card-terracotta card-with-img">
      <img src="./assets/images/nav-enveloppes.webp" alt="Enveloppes fleuries" class="card-thumb" />
      <div>
        <div class="card-kicker">À deux${answeredCount ? ` • ${answeredCount} réponse${answeredCount > 1 ? 's' : ''} gardée${answeredCount > 1 ? 's' : ''}` : ''}</div>
        <p class="card-text" style="margin-bottom:0;">Chacun répond de son côté; les réponses se dévoilent ensemble seulement avec vos deux accords.</p>
      </div>
    </div>

    ${ambiances.length > 1 ? `
      <div class="category-tabs" role="tablist">
        <button class="cat-tab ${ambiance === 'toutes' ? 'active' : ''}" data-amb="toutes">Toutes</button>
        ${ambiances.map((a) => `<button class="cat-tab ${ambiance === a ? 'active' : ''}" data-amb="${esc(a)}">${esc(ambianceLabel(a))}</button>`).join('')}
      </div>
    ` : ''}

    ${items.slice(0, shown).map((e) => {
      const ans = answers[e.id];
      const isOpen = openId === e.id;
      return `
      <div class="card card-terracotta">
        <div class="card-kicker">${esc(e.id)} • ${esc(ambianceLabel(e.ambiance))}${e.optInRequired ? ' • Accord préalable' : ''}</div>
        <h2 class="card-title">${esc(e.text)}</h2>
        ${isOpen ? `
          <textarea class="text-input" rows="3" data-answer-input="${esc(e.id)}" placeholder="Ta réponse reste privée jusqu'à vos deux accords…">${esc(ans?.text || '')}</textarea>
          <div class="btn-row">
            <button class="btn btn-primary" data-save="${esc(e.id)}">Garder ma réponse</button>
            <button class="btn" data-cancel="${esc(e.id)}">Annuler</button>
          </div>
        ` : ans ? `
          <p class="helper-note" style="color:var(--olive); font-weight:600; margin-bottom:8px;">Ta réponse est gardée en privé (${esc(ans.date)}).</p>
          <button class="btn" data-open="${esc(e.id)}">Relire ou modifier</button>
        ` : `
          <button class="btn" data-open="${esc(e.id)}">Répondre en privé</button>
        `}
      </div>`;
    }).join('')}

    ${items.length > shown ? `
      <div class="btn-row" style="justify-content:center; margin-bottom:16px;">
        <button id="btn-more-env" class="btn">Voir d'autres enveloppes (${items.length - shown})</button>
      </div>
    ` : ''}
  `;

  if (focusId) {
    const el = container.querySelector(`[data-answer-input="${CSS.escape(focusId)}"]`);
    focusId = null;
    if (el) requestAnimationFrame(() => { el.closest('.card')?.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); });
  }

  const rerender = () => renderEnveloppes(container);

  container.querySelectorAll('[data-amb]').forEach((btn) => btn.addEventListener('click', () => {
    ambiance = btn.dataset.amb;
    shown = PAGE;
    openId = null;
    rerender();
  }));
  container.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => {
    openId = btn.dataset.open;
    rerender();
    container.querySelector(`[data-answer-input="${CSS.escape(openId)}"]`)?.focus();
  }));
  container.querySelectorAll('[data-cancel]').forEach((btn) => btn.addEventListener('click', () => {
    openId = null;
    rerender();
  }));
  container.querySelectorAll('[data-save]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.save;
    const text = container.querySelector(`[data-answer-input="${CSS.escape(id)}"]`)?.value.trim();
    const list = loadJSON(ANSWERS_KEY, {});
    if (text) list[id] = { text, date: todayFr() };
    else delete list[id];
    saveJSON(ANSWERS_KEY, list);
    openId = null;
    if (text) toast('Réponse gardée en privé.');
    rerender();
  }));
  container.querySelector('#btn-more-env')?.addEventListener('click', () => {
    shown += PAGE;
    rerender();
  });
}
