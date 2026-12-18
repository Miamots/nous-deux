/*
 * Jardin (v19) — un endroit calme où il fait bon revenir, jamais une mesure de la relation.
 * L'arbre signature en haut, puis quatre portes :
 *   Une pause ensemble (banc) · Nos rêves et projets (boussole) · Nos envies pour plus tard (chemin) · Nos petits rituels (lanterne)
 * Les dix anciens raccourcis sont retirés du Jardin seulement : leurs contenus restent dans leurs onglets, intacts.
 * Aucune donnée propre au Jardin : les idées viennent de data/jardin-idees.json, les envies de « Mes envies pour plus tard »
 * (privé) et, quand la personne le choisit, du fil commun existant (kind 'envie').
 */
import { esc, loadJSON, saveJSON, toast } from './utils.js';
import { loadInspirations, isBookmarked, addBookmark, removeBookmark, loadBookmarks, addCustomEnvie, setEnvieShared } from './suggestions.js';
import { isLinked, getPartner, partnerItems, myShared, reactToPartner } from './sync.js';
import { openInvite, openEnvies, proposeEnvie } from './accueil.js';
import { markSeen, feedKey } from './nouveautes.js';

const IMG = './assets/images';
const PAUSE_KEY = 'nous_deux_jardin_pause'; // { date, id } : l'idée de pause affichée aujourd'hui (privé, sur l'appareil)

let tempted = null;      // id d'idée dont la suite est affichée
let showAllPauses = false;
let reveOpen = null;     // { id, mode: 'jaser' | 'garder' }

const go = (h) => { if (location.hash === h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };
const back = '<button class="link-btn back-link" data-back>‹ Notre jardin</button>';

export async function renderJardin(container, { param } = {}) {
  const rerender = () => renderJardin(container, { param });
  if (param === 'pause') return renderPause(container, rerender);
  if (param === 'reves') return renderReves(container, rerender);
  if (param === 'rituels') return renderRituels(container, rerender);
  if (param === 'envies') return renderEnvies(container, rerender);
  return renderHome(container);
}

function renderHome(container) {
  const linked = isLinked();
  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Notre jardin</h1>
      <p class="greeting-date">Chacun a ses propres racines. Chacun continue à grandir. Et leurs branches se rejoignent sans qu’un arbre doive porter l’autre.</p>
    </div>
    <div class="card garden-placeholder">
      <img src="${IMG}/deux-arbres.webp" alt="Nos deux arbres entrelacés" class="hero-trees" />
    </div>
    <div class="door-grid garden-doors">
      <button type="button" class="door-tile" data-door="pause">
        <img src="${IMG}/nav-banc.webp" alt="" loading="lazy" />
        <strong>Une pause ensemble</strong>
        <span>Un petit moment pour souffler.</span>
      </button>
      <button type="button" class="door-tile" data-door="reves">
        <img src="${IMG}/jardin-boussole.webp" alt="" loading="lazy" />
        <strong>Nos rêves et projets</strong>
        <span>Imaginer, sans devoir décider.</span>
      </button>
      <button type="button" class="door-tile" data-door="envies">
        <img src="${IMG}/nav-sentier.webp" alt="" loading="lazy" />
        <strong>${linked ? 'Nos envies pour plus tard' : 'Mes envies pour plus tard'}</strong>
        <span>${linked ? 'Les idées que l’un ou l’autre a proposées.' : 'Visible par toi seulement.'}</span>
      </button>
      <button type="button" class="door-tile" data-door="rituels">
        <img src="${IMG}/jardin-lanterne.webp" alt="" loading="lazy" />
        <strong>Nos petits rituels</strong>
        <span>Des idées à revisiter quand ça adonne.</span>
      </button>
    </div>
    <details class="garden-where">
      <summary class="helper-note">Où retrouver le reste?</summary>
      <p class="helper-note">Enveloppes : onglet Enveloppes. Souvenirs, mots doux et « Ce que j’aime de toi » : Histoire. Nos besoins : Nos univers. Petits jeux et questions : Aujourd’hui › Passer un moment. Rien n’a été effacé.</p>
    </details>
  `;
  container.querySelectorAll('[data-door]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.door === 'envies' && !isLinked()) return openEnvies(() => {});
    go(`#jardin/${b.dataset.door}`);
  }));
}

async function ideasOf(kind) {
  const pool = await loadInspirations();
  return pool.filter((i) => i.type === 'jardin' && i.gardenKind === kind);
}

function bindBack(container) { container.querySelector('[data-back]')?.addEventListener('click', () => go('#jardin')); }

const keepBtn = (it) => {
  const saved = isBookmarked(it.id);
  return `<button class="btn ${saved ? 'is-done' : ''}" data-keep="${esc(it.id)}" aria-pressed="${saved}">${saved ? 'Gardée ✓' : 'Garder pour plus tard'}</button>`;
};
function bindKeep(container, pool, rerender) {
  container.querySelectorAll('[data-keep]').forEach((b) => b.addEventListener('click', () => {
    const it = pool.find((i) => i.id === b.dataset.keep);
    if (!it) return;
    if (isBookmarked(it.id)) {
      const e = loadBookmarks().find((x) => x.id === it.id);
      if (e?.shared && !confirm('Cette idée est proposée à l’autre. La retirer de tes envies la retire aussi de « Nos envies pour plus tard »?')) return;
      removeBookmark(it.id); toast('Retirée de tes envies.');
    } else { addBookmark(it); toast('Gardée dans Mes envies pour plus tard (privé).'); }
    rerender();
  }));
}

/* ---------- Une pause ensemble ---------- */
async function renderPause(container, rerender) {
  const ideas = await ideasOf('pause');
  const today = new Date().toLocaleDateString('fr-CA');
  const st = loadJSON(PAUSE_KEY, {});
  let cur = ideas.find((i) => i.id === st.id && st.date === today);
  if (!cur) { cur = ideas[Math.floor(Math.random() * ideas.length)]; saveJSON(PAUSE_KEY, { date: today, id: cur.id }); }
  const pName = getPartner()?.name;
  const card = (it, full) => `
    <div class="card ${full ? 'card-sage card-with-img' : ''} idea-card">
      ${full ? `<img src="${IMG}/nav-banc.webp" alt="" class="card-thumb" />` : ''}
      <div>
        <div class="card-kicker">Une pause ensemble${it.timeLabel ? ` · ${esc(it.timeLabel)}` : ''}</div>
        <h2 class="card-title">${esc(it.title)}</h2>
        <p class="card-text">${esc(it.text)}</p>
        ${tempted === it.id ? `<p class="inspiration-note">Belle idée. À vivre à ta façon, quand le moment s’y prête : rien à cocher, rien n’est enregistré. Une pause chacun de son côté est aussi une réponse valable.</p>` : ''}
        <div class="btn-row">
          ${tempted === it.id ? (isLinked() ? `<button class="btn btn-primary" data-invite="${esc(it.id)}">Inviter ${esc(pName)}</button>` : '') : `<button class="btn btn-primary" data-try="${esc(it.id)}">Ça me tente</button>`}
          ${full ? '<button class="btn" data-other>Autre idée</button>' : ''}
          ${keepBtn(it)}
        </div>
        ${full ? '<div class="inspiration-links"><button class="link-btn" data-later>Pas maintenant</button></div>' : ''}
      </div>
    </div>`;
  container.innerHTML = `
    ${back}
    <div class="greeting-block"><h1 class="greeting-title">Une pause ensemble</h1>
      <p class="greeting-date">Chaque idée peut se vivre hors de l’appli. Aucune obligation de répondre.</p></div>
    ${card(cur, true)}
    <button class="link-btn" data-all>${showAllPauses ? 'Masquer les autres idées' : 'Voir toutes les idées de pause'}</button>
    ${showAllPauses ? ideas.filter((i) => i.id !== cur.id).map((i) => card(i, false)).join('') : ''}
  `;
  bindBack(container);
  container.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => { tempted = b.dataset.try; rerender(); }));
  container.querySelectorAll('[data-invite]').forEach((b) => b.addEventListener('click', () => {
    const it = ideas.find((i) => i.id === b.dataset.invite);
    openInvite({ ...it, detail: '' }, rerender);
  }));
  container.querySelector('[data-other]')?.addEventListener('click', () => {
    const others = ideas.filter((i) => i.id !== cur.id);
    const next = others[Math.floor(Math.random() * others.length)];
    saveJSON(PAUSE_KEY, { date: today, id: next.id });
    tempted = null; rerender();
  });
  container.querySelector('[data-later]')?.addEventListener('click', () => { tempted = null; go('#jardin'); });
  container.querySelector('[data-all]').addEventListener('click', () => { showAllPauses = !showAllPauses; rerender(); });
  bindKeep(container, ideas, rerender);
}

/* ---------- Nos rêves et projets ---------- */
async function renderReves(container, rerender) {
  const ideas = await ideasOf('reve');
  const linked = isLinked();
  const pName = getPartner()?.name || 'l’autre';
  const mine = loadBookmarks().filter((b) => b.custom && b.category === 'reve');
  container.innerHTML = `
    ${back}
    <div class="greeting-block"><h1 class="greeting-title">Nos rêves et projets</h1>
      <p class="greeting-date">Rêver sans échéance. Un rêve partagé n’est pas un engagement.</p></div>
    ${mine.length ? `
      <h3 class="section-heading">Mes envies gardées</h3>
      ${mine.map((e) => `
        <div class="card">
          <div class="card-kicker">${esc(e.title || 'Mon envie')}${e.shared ? ` · proposée à ${esc(pName)} ✓` : ' · privée'}</div>
          <p class="card-text">${esc(e.text)}</p>
          ${e.shared ? reactionLine(e.id, pName) : ''}
          <div class="btn-row">
            ${linked ? (e.shared ? `<button class="btn" data-unshare="${esc(e.id)}">Ne plus proposer</button>` : `<button class="btn" data-propose="${esc(e.id)}">Proposer à ${esc(pName)}</button>`) : ''}
            <button class="link-btn" data-remove="${esc(e.id)}">Retirer</button>
          </div>
        </div>`).join('')}` : ''}
    <h3 class="section-heading">Des pistes pour rêver</h3>
    ${ideas.map((it) => `
      <div class="card idea-card ${reveOpen?.id === it.id && reveOpen.mode === 'jaser' ? 'card-sage' : ''}">
        <div class="card-kicker">${esc(it.title)}</div>
        <p class="${reveOpen?.id === it.id && reveOpen.mode === 'jaser' ? 'card-title' : 'card-text'}">${esc(it.text)}</p>
        ${reveOpen?.id === it.id && reveOpen.mode === 'jaser' ? '<p class="helper-note">À jaser de vive voix, quand ça vous tente. Rien n’est enregistré.</p>' : ''}
        ${reveOpen?.id === it.id && reveOpen.mode === 'garder' ? `
          <div data-no-refresh>
            <label class="field-label" for="reve-text">Mon envie <span class="helper-note">(privée)</span></label>
            <textarea id="reve-text" class="text-input" rows="3" maxlength="1000" placeholder="Dans tes mots…"></textarea>
            <div class="btn-row">
              <button class="btn btn-primary" data-save-reve="${esc(it.id)}">Garder</button>
              <button class="btn" data-close>Annuler</button>
            </div>
          </div>` : `
          <div class="btn-row">
            <button class="btn" data-jaser="${esc(it.id)}">${reveOpen?.id === it.id ? 'Fermer' : 'Juste en jaser'}</button>
            <button class="btn" data-garder="${esc(it.id)}">Garder une envie</button>
          </div>`}
      </div>`).join('')}
    <p class="helper-note">Il n’y a rien à remplir. Gardez une idée ici quand ça vous tente.</p>
  `;
  bindBack(container);
  container.querySelectorAll('[data-jaser]').forEach((b) => b.addEventListener('click', () => { reveOpen = reveOpen?.id === b.dataset.jaser ? null : { id: b.dataset.jaser, mode: 'jaser' }; rerender(); }));
  container.querySelectorAll('[data-garder]').forEach((b) => b.addEventListener('click', () => {
    reveOpen = { id: b.dataset.garder, mode: 'garder' }; rerender();
    requestAnimationFrame(() => container.querySelector('#reve-text')?.focus());
  }));
  container.querySelector('[data-close]')?.addEventListener('click', () => { reveOpen = null; rerender(); });
  container.querySelector('[data-save-reve]')?.addEventListener('click', (e) => {
    const it = ideas.find((i) => i.id === e.currentTarget.dataset.saveReve);
    const text = container.querySelector('#reve-text').value.trim();
    if (!text) { toast('Écris ton envie en quelques mots.'); return; }
    addCustomEnvie({ category: 'reve', title: it.title, text, prompt: it.text });
    reveOpen = null;
    toast('Gardée pour toi.');
    rerender();
  });
  bindEnvieButtons(container, rerender);
}

function reactionLine(localId, pName) {
  const d = myShared(`envie_${localId}`);
  if (!d || (!d.partnerHeart && !d.partnerReply)) return '';
  return `<p class="helper-note partner-reaction">${d.partnerHeart ? `♥ ${esc(pName)}` : esc(pName)}${d.partnerReply ? ` : « ${esc(d.partnerReply)} »` : ''}</p>`;
}

function bindEnvieButtons(container, rerender) {
  container.querySelectorAll('[data-propose]').forEach((b) => b.addEventListener('click', () => {
    const e = loadBookmarks().find((x) => x.id === b.dataset.propose);
    if (e) proposeEnvie({ id: e.id, title: e.title || 'Une envie', text: e.text, category: e.category || 'reve' }, rerender);
  }));
  container.querySelectorAll('[data-unshare]').forEach((b) => b.addEventListener('click', () => {
    setEnvieShared(b.dataset.unshare, false);
    toast('Ce n’est plus proposé. Ce qui a déjà été vu ne peut pas être effacé.');
    rerender();
  }));
  container.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => {
    if (!confirm('Retirer cette envie? Si elle était proposée, elle ne le sera plus.')) return;
    removeBookmark(b.dataset.remove); rerender();
  }));
}

/* ---------- Nos petits rituels ---------- */
async function renderRituels(container, rerender) {
  const ideas = await ideasOf('rituel');
  const linked = isLinked();
  const pName = getPartner()?.name || 'l’autre';
  const shared = new Set(loadBookmarks().filter((b) => b.shared).map((b) => b.id));
  container.innerHTML = `
    ${back}
    <div class="greeting-block"><h1 class="greeting-title">Nos petits rituels</h1>
      <p class="greeting-date">Un rituel, c’est une idée qu’on aime revisiter quand ça adonne. Aucun calendrier, aucun rappel, rien à réussir.</p></div>
    ${ideas.map((it) => `
      <div class="card idea-card">
        <div class="card-kicker">${esc(it.title)}${shared.has(it.id) ? ` · proposé à ${esc(pName)} ✓` : ''}</div>
        <p class="card-text">${esc(it.text)}</p>
        ${tempted === it.id ? '<p class="inspiration-note">Belle idée. À vivre à votre façon, quand l’envie est là des deux côtés.</p>' : ''}
        ${shared.has(it.id) ? reactionLine(it.id, pName) : ''}
        <div class="btn-row">
          ${tempted === it.id ? '' : `<button class="btn" data-try="${esc(it.id)}">Ça me tente</button>`}
          ${keepBtn(it)}
          ${linked ? (shared.has(it.id) ? `<button class="btn" data-unshare="${esc(it.id)}">Ne plus proposer</button>` : `<button class="btn" data-propose-r="${esc(it.id)}">Proposer à ${esc(pName)}</button>`) : ''}
        </div>
      </div>`).join('')}
  `;
  bindBack(container);
  container.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => { tempted = b.dataset.try; rerender(); }));
  container.querySelectorAll('[data-propose-r]').forEach((b) => b.addEventListener('click', () => {
    const it = ideas.find((i) => i.id === b.dataset.proposeR);
    proposeEnvie({ id: it.id, title: it.title, text: it.text, category: 'rituel' }, rerender);
  }));
  bindKeep(container, ideas, rerender);
  bindEnvieButtons(container, rerender);
}

/* ---------- Nos envies pour plus tard (seulement ce qui a été explicitement proposé) ---------- */
async function renderEnvies(container, rerender) {
  if (!isLinked()) { go('#jardin'); return openEnvies(() => {}); }
  const p = getPartner();
  const pName = p?.name || 'l’autre';
  const mine = loadBookmarks().filter((b) => b.shared);
  const theirs = partnerItems('envie');
  markSeen(Object.fromEntries(theirs.map((d) => [feedKey(d), d.ts || Date.now()])));
  const catLabel = { pause: 'Une pause ensemble', reve: 'Nos rêves et projets', rituel: 'Nos petits rituels', quiz: 'Après un quiz', inspiration: 'Une inspiration' };
  container.innerHTML = `
    ${back}
    <div class="greeting-block"><h1 class="greeting-title">Nos envies pour plus tard</h1>
      <p class="greeting-date">Les idées que l’un ou l’autre a choisi de proposer. Une envie n’est pas une tâche : rien à faire, rien en retard.</p></div>
    ${theirs.length ? `<h3 class="section-heading">Proposées par ${esc(pName)}</h3>${theirs.map((d) => `
      <div class="card from-partner">
        <div class="card-kicker">${esc(catLabel[d.category] || 'Une envie')}</div>
        <h2 class="card-title">${esc(d.title)}</h2>
        ${d.text ? `<p class="card-text">${esc(d.text)}</p>` : ''}
        ${d.note ? `<p class="helper-note">« ${esc(d.note)} »</p>` : ''}
        <div class="btn-row">
          <button class="btn heart-btn ${d.partnerHeart ? 'is-on' : ''}" data-heart="${esc(d.id)}" aria-pressed="${!!d.partnerHeart}">${d.partnerHeart ? '♥ Ça me tente aussi' : '♡ Ça me tente aussi'}</button>
        </div>
        <div class="reply-row" data-no-refresh>
          <input class="text-input" type="text" maxlength="300" data-reply-input="${esc(d.id)}" value="${esc(d.partnerReply || '')}" placeholder="Une nuance, si tu veux (facultatif)" />
          <button class="btn" data-reply="${esc(d.id)}">Envoyer</button>
        </div>
      </div>`).join('')}` : ''}
    ${mine.length ? `<h3 class="section-heading">Proposées par moi</h3>${mine.map((e) => `
      <div class="card">
        <div class="card-kicker">${esc(catLabel[e.category] || 'Une envie')}</div>
        <h2 class="card-title">${esc(e.title || '')}</h2>
        ${e.text ? `<p class="card-text">${esc(e.text)}</p>` : ''}
        ${reactionLine(e.id, pName)}
        <div class="btn-row"><button class="btn" data-unshare="${esc(e.id)}">Retirer</button></div>
      </div>`).join('')}` : ''}
    ${!theirs.length && !mine.length ? '<div class="card"><p class="card-text" style="margin:0;">Il n’y a rien à remplir. Gardez une idée ici quand ça vous tente : depuis « Mes envies pour plus tard », le bouton « J’aimerais te proposer cette idée » la dépose ici.</p></div>' : ''}
    <div class="btn-row"><button class="btn" data-private>Mes envies pour plus tard (privé)</button></div>
  `;
  bindBack(container);
  bindEnvieButtons(container, rerender);
  container.querySelector('[data-private]').addEventListener('click', () => openEnvies(rerender));
  container.querySelectorAll('[data-heart]').forEach((b) => b.addEventListener('click', () => reactToPartner(b.dataset.heart, { heart: b.getAttribute('aria-pressed') !== 'true' })));
  container.querySelectorAll('[data-reply]').forEach((b) => b.addEventListener('click', () => {
    const input = container.querySelector(`[data-reply-input="${CSS.escape(b.dataset.reply)}"]`);
    const text = input?.value.trim();
    if (!text) return;
    input.defaultValue = text;
    reactToPartner(b.dataset.reply, { reply: text });
    toast('Envoyé.');
  }));
}
