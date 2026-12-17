import { esc, loadData, loadJSON, saveJSON, toast, todayFr } from './utils.js';
import {
  isLinked, getPartner, myUid, envelopeExchanges, envelopeExchange,
  answerEnvelope, setEnvelopeReady, myEnvelopeAnswer, revealedAnswers
} from './sync.js';
import { markSeen } from './nouveautes.js';

const ANSWERS_KEY = 'nous_deux_enveloppes_reponses'; // réponses privées (mode sans partenaire relié)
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
const drafts = new Map();     // brouillons en cours, le temps de la session
const answerCache = new Map(); // ma réponse (lue dans Firebase) ou les deux réponses dévoilées

let custom = null; // { inspirationId, text } : la question d'une inspiration, à envoyer

/** Ouvre une enveloppe précise : un id de la banque ou d'un échange, ou { inspirationId, text } pour la question d'une inspiration. */
export function focusEnvelope(target) {
  if (target && typeof target === 'object') {
    // Un échange non dévoilé existe déjà pour cette inspiration : on le reprend.
    const open = envelopeExchanges().find((e) => e.inspirationId === target.inspirationId && !e.revealed);
    if (open) { focusId = open.id; return; }
    custom = { ...target, id: `I-${target.inspirationId}-${Date.now().toString(36)}` };
    focusId = custom.id;
  } else {
    focusId = target;
  }
}

export const ANSWERS_STORAGE_KEY = ANSWERS_KEY;

export async function renderEnveloppes(container) {
  return isLinked() ? renderLinked(container) : renderLocal(container);
}

/* ===========================================================================
 * À deux (comptes reliés) : chacun répond de son côté; les réponses s'ouvrent
 * seulement quand les deux ont répondu ET donné leur accord.
 * ======================================================================== */
async function renderLinked(container) {
  const all = (await loadData('enveloppes')).filter((e) => e.status !== 'draft');
  const byId = new Map(all.map((e) => [e.id, e]));
  const me = myUid();
  const partner = getPartner();
  const name = esc(partner.name);
  const local = loadJSON(ANSWERS_KEY, {});
  const rerender = () => renderLinked(container);

  const exchanges = envelopeExchanges().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const statusOf = (ex) => {
    const mineA = !!ex.answered?.[me], theirsA = !!ex.answered?.[partner.uid];
    const mineR = !!ex.ready?.[me], theirsR = !!ex.ready?.[partner.uid];
    if (ex.revealed) return 'revealed';
    if (!mineA) return 'toAnswer';
    if (!mineR) return 'needMyConsent';
    if (!theirsA) return 'waitAnswer';
    if (!theirsR) return 'waitConsent';
    return 'opening';
  };
  const order = { toAnswer: 0, revealed: 1, needMyConsent: 2, waitAnswer: 3, waitConsent: 4, opening: 5 };
  exchanges.sort((a, b) => order[statusOf(a)] - order[statusOf(b)]);

  const exchanged = new Set(exchanges.map((e) => e.id));
  if (custom && exchanged.has(custom.id)) custom = null;
  if (custom) byId.set(custom.id, { id: custom.id, text: custom.text, ambiance: '', inspirationId: custom.inspirationId });
  const catalog = all.filter((e) => !exchanged.has(e.id));
  const ambiances = [...new Set(catalog.map((e) => e.ambiance).filter(Boolean))];

  if (focusId) {
    openId = focusId;
    if (!exchanged.has(focusId) && focusId !== custom?.id) {
      ambiance = 'toutes';
      const idx = catalog.findIndex((e) => e.id === focusId);
      if (idx >= 0) shown = Math.max(PAGE, idx + 1);
    }
  }
  const items = ambiance === 'toutes' ? catalog : catalog.filter((e) => e.ambiance === ambiance);

  // Ma réponse (pour relire ou modifier) et, une fois dévoilée, les deux réponses.
  const needsLoad = (ex) => ex && (ex.revealed ? !('theirs' in (answerCache.get(ex.id) || {})) : !answerCache.has(ex.id));
  if (openId && exchanged.has(openId) && needsLoad(envelopeExchange(openId))) {
    const ex = envelopeExchange(openId);
    const load = ex.revealed ? revealedAnswers(openId) : myEnvelopeAnswer(openId).then((mine) => ({ mine }));
    const id = openId;
    load.then((r) => { answerCache.set(id, r || {}); if (location.hash === '#enveloppes' && openId === id) rerender(); });
  }
  if (openId) {
    const ex = envelopeExchange(openId);
    if (ex?.revealed) markSeen({ [`envr:${ex.id}`]: ex.revealedAt || Date.now() });
  }

  const answerForm = (env, { isNew, existing }) => `
    <textarea class="text-input" rows="3" data-answer-input="${esc(env.id)}" placeholder="Ta réponse reste privée jusqu'à vos deux accords…">${esc(drafts.get(env.id) ?? existing ?? local[env.id]?.text ?? '')}</textarea>
    <label class="share-toggle">
      <input type="checkbox" data-consent="${esc(env.id)}" />
      <span>J’accepte de dévoiler nos réponses quand nous aurons répondu tous les deux.</span>
    </label>
    <div class="btn-row">
      <button class="btn btn-primary" data-send="${esc(env.id)}">${isNew ? `Répondre et l’envoyer à ${name}` : 'Garder ma réponse'}</button>
      <button class="btn" data-cancel="${esc(env.id)}">Annuler</button>
    </div>`;

  const exchangeCard = (ex) => {
    const env = byId.get(ex.id) || { id: ex.id, text: ex.text, ambiance: ex.ambiance };
    const st = statusOf(ex);
    const isOpen = openId === ex.id;
    const cached = answerCache.get(ex.id);
    const fromLabel = ex.from === me ? `Envoyée à ${name}` : `De ${name}`;
    let body = '';
    if (st === 'revealed') {
      body = isOpen ? (cached && 'theirs' in cached ? `
        <div class="env-answers">
          <div class="env-answer"><div class="card-kicker">${name}</div><p class="card-text" style="white-space:pre-line;">${esc(cached.theirs || '…')}</p></div>
          <div class="env-answer"><div class="card-kicker">Toi</div><p class="card-text" style="white-space:pre-line;">${esc(cached.mine || '…')}</p></div>
        </div>
        <button class="btn" data-close="${esc(ex.id)}">Refermer</button>` : '<p class="helper-note">Ouverture…</p>')
        : `<p class="helper-note env-status">Prête à être ouverte ♥</p><button class="btn btn-primary" data-open="${esc(ex.id)}">Ouvrir l’enveloppe</button>`;
    } else if (st === 'toAnswer') {
      body = isOpen ? answerForm(env, { isNew: false })
        : `<p class="helper-note env-status">${ex.answered?.[partner.uid] ? `${name} a déjà répondu. À toi, quand tu veux.` : `${name} t’invite à répondre.`}</p>
           <button class="btn btn-primary" data-open="${esc(ex.id)}">Répondre en privé</button>`;
    } else {
      const status = {
        needMyConsent: 'Ta réponse est gardée en privé. Elle sera dévoilée seulement avec ton accord.',
        waitAnswer: `Ta réponse est gardée en privé. En attente de la réponse de ${name}.`,
        waitConsent: `Vous avez répondu tous les deux. En attente de l’accord de ${name}.`,
        opening: 'Vous avez tous les deux donné votre accord. Ouverture…'
      }[st];
      body = isOpen && st !== 'opening' ? answerForm(env, { isNew: false, existing: cached?.mine }) : `
        <p class="helper-note env-status">${status}</p>
        <div class="btn-row">
          ${st === 'needMyConsent' ? `<button class="btn btn-primary" data-ready="${esc(ex.id)}">Je suis prêt·e à dévoiler</button>` : ''}
          ${st !== 'opening' ? `<button class="btn" data-open="${esc(ex.id)}">Relire ou modifier</button>` : ''}
        </div>`;
    }
    return `
      <div class="card card-terracotta" id="env-${esc(ex.id)}">
        <div class="card-kicker">${fromLabel} • ${esc(ambianceLabel(ex.ambiance || env.ambiance))}</div>
        <h2 class="card-title">${esc(ex.text || env.text)}</h2>
        ${body}
      </div>`;
  };

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Enveloppes à deux</h1>
      <p class="greeting-date">Découvrir nos réponses mutuelles. Aucune réponse n'est visible avant vos deux accords explicites.</p>
    </div>
    <div class="card card-terracotta card-with-img">
      <img src="./assets/images/nav-enveloppes.webp" alt="Enveloppes fleuries" class="card-thumb" />
      <div>
        <div class="card-kicker">Avec ${name}</div>
        <p class="card-text" style="margin-bottom:0;">Choisis une question, réponds de ton côté et envoie-la. ${name} répond du sien. Vos réponses s’ouvrent ensemble, avec vos deux accords.</p>
      </div>
    </div>

    ${exchanges.length ? `<h3 class="section-heading">Entre vous deux</h3>${exchanges.map(exchangeCard).join('')}` : ''}

    ${custom ? `
      <div class="card card-terracotta" id="env-${esc(custom.id)}">
        <div class="card-kicker">Inspirée de l’idée du jour</div>
        <h2 class="card-title">${esc(custom.text)}</h2>
        ${answerForm(byId.get(custom.id), { isNew: true })}
      </div>` : ''}

    <h3 class="section-heading">Choisir une enveloppe</h3>
    ${ambiances.length > 1 ? `
      <div class="category-tabs" role="tablist">
        <button class="cat-tab ${ambiance === 'toutes' ? 'active' : ''}" data-amb="toutes">Toutes</button>
        ${ambiances.map((a) => `<button class="cat-tab ${ambiance === a ? 'active' : ''}" data-amb="${esc(a)}">${esc(ambianceLabel(a))}</button>`).join('')}
      </div>
    ` : ''}

    ${items.slice(0, shown).map((e) => `
      <div class="card card-terracotta" id="env-${esc(e.id)}">
        <div class="card-kicker">${esc(e.id)} • ${esc(ambianceLabel(e.ambiance))}${e.optInRequired ? ' • Accord préalable' : ''}</div>
        <h2 class="card-title">${esc(e.text)}</h2>
        ${openId === e.id ? answerForm(e, { isNew: true }) : `<button class="btn" data-open="${esc(e.id)}">Répondre et l’envoyer</button>`}
      </div>`).join('')}

    ${items.length > shown ? `
      <div class="btn-row" style="justify-content:center; margin-bottom:16px;">
        <button id="btn-more-env" class="btn">Voir d'autres enveloppes (${items.length - shown})</button>
      </div>
    ` : ''}
  `;

  if (focusId) {
    const target = focusId;
    focusId = null;
    requestAnimationFrame(() => {
      const card = container.querySelector(`#env-${CSS.escape(target)}`);
      card?.scrollIntoView({ block: 'center' });
      card?.querySelector('textarea')?.focus({ preventScroll: true });
    });
  }

  const keepDrafts = () => container.querySelectorAll('[data-answer-input]').forEach((t) => drafts.set(t.dataset.answerInput, t.value));

  container.querySelectorAll('[data-amb]').forEach((btn) => btn.addEventListener('click', () => {
    keepDrafts(); ambiance = btn.dataset.amb; shown = PAGE; openId = null; rerender();
  }));
  container.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => {
    keepDrafts(); openId = btn.dataset.open; focusId = openId; answerCache.delete(openId); rerender();
  }));
  container.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', () => { openId = null; rerender(); }));
  container.querySelectorAll('[data-cancel]').forEach((btn) => btn.addEventListener('click', () => {
    drafts.delete(btn.dataset.cancel);
    if (custom?.id === btn.dataset.cancel) custom = null;
    openId = null; rerender();
  }));
  container.querySelectorAll('[data-ready]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try { await setEnvelopeReady(btn.dataset.ready); toast('Ton accord est donné. L’enveloppe s’ouvrira quand vous serez prêts tous les deux.'); }
    catch (err) { console.warn(err); toast('Ça n’a pas fonctionné. Réessaie dans un moment.'); btn.disabled = false; }
  }));
  container.querySelectorAll('[data-send]').forEach((btn) => btn.addEventListener('click', async () => {
    const id = btn.dataset.send;
    const text = container.querySelector(`[data-answer-input="${CSS.escape(id)}"]`)?.value.trim();
    const ready = !!container.querySelector(`[data-consent="${CSS.escape(id)}"]`)?.checked;
    if (!text) { toast('Écris ta réponse d’abord.'); return; }
    const env = byId.get(id) || envelopeExchange(id);
    btn.disabled = true;
    try {
      const isNew = !envelopeExchange(id);
      await answerEnvelope(env, text, { ready });
      drafts.delete(id);
      if (custom?.id === id) custom = null;
      answerCache.set(id, { mine: text });
      openId = null;
      toast(isNew ? `Enveloppe envoyée à ${partner.name} ♥` : 'Réponse gardée en privé.');
      rerender();
    } catch (err) {
      console.warn(err);
      toast(err.message?.includes('dévoilée') ? err.message : 'L’envoi n’a pas fonctionné. Vérifie ta connexion et réessaie.');
      btn.disabled = false;
    }
  }));
  container.querySelector('#btn-more-env')?.addEventListener('click', () => { keepDrafts(); shown += PAGE; rerender(); });
}

/* ===========================================================================
 * Sans partenaire relié : réponses privées sur l'appareil (comportement d'origine).
 * ======================================================================== */
async function renderLocal(container) {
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
        <p class="card-text" style="margin-bottom:0;">Chacun répond de son côté; les réponses se dévoilent ensemble seulement avec vos deux accords. Reliez vos comptes (bouton rond) pour vous envoyer des enveloppes.</p>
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

  const rerender = () => renderLocal(container);

  container.querySelectorAll('[data-amb]').forEach((btn) => btn.addEventListener('click', () => {
    ambiance = btn.dataset.amb; shown = PAGE; openId = null; rerender();
  }));
  container.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => {
    openId = btn.dataset.open; rerender();
    container.querySelector(`[data-answer-input="${CSS.escape(openId)}"]`)?.focus();
  }));
  container.querySelectorAll('[data-cancel]').forEach((btn) => btn.addEventListener('click', () => { openId = null; rerender(); }));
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
  container.querySelector('#btn-more-env')?.addEventListener('click', () => { shown += PAGE; rerender(); });
}
