/*
 * v19 — Mon jardin intérieur : journal personnel, privé et facultatif (route #jardin-interieur).
 *
 * Stockage : nous_deux_journal (pages) et nous_deux_journal_brouillon ({ draft, kept }) — copiés seulement dans
 * users/{uid}/state (règle Firestore : propriétaire seulement). Jamais dans le fil commun, une nouveauté, un compteur
 * ou une notification. L'autre ne voit ni le contenu, ni l'existence, ni la date des pages.
 * Partager reste un geste séparé : un nouveau brouillon dans « J'ai envie de te partager… », vide ou avec un passage
 * choisi et prévisualisé par l'auteur. La page d'origine reste privée.
 * Pas d'IA ici : la porte « Prendre du recul avec l'IA » est masquée tant que Gemini n'est pas branché côté serveur.
 */
import { esc, loadData, loadJSON, saveJSON, toast } from './utils.js';
import { isLinked, getPartner } from './sync.js';
import { dictationSupported, startDictation } from './media.js';
import { shareFromJournal } from './accueil.js';
import { setUniversIntent } from './univers.js';

const JOURNAL_KEY = 'nous_deux_journal';
const DRAFT_KEY = 'nous_deux_journal_brouillon';

const loadPages = () => { const l = loadJSON(JOURNAL_KEY, []); return Array.isArray(l) ? l : []; };
const savePages = (l) => saveJSON(JOURNAL_KEY, l);
const loadExtra = () => ({ draft: null, kept: [], ...loadJSON(DRAFT_KEY, {}) });
const saveExtra = (x) => saveJSON(DRAFT_KEY, x);

let promptsPromise = null;
const loadPrompts = () => (promptsPromise ||= loadData('journal-pistes').catch((e) => { promptsPromise = null; throw e; }));

/* État d'écran (session seulement) */
let composer = null;      // { id?, title, text, promptId }
let pisteTheme = null;    // filtre facultatif
let pisteId = null;       // piste affichée
let search = '';
let readTheme = null;
let dictation = null;

const fmtDate = (ts) => new Date(ts).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
/** Aller à une route; si on y est déjà, la redessiner (le hash ne change pas). */
const go = (h) => { if (location.hash === h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };

export async function renderJournal(container, { param } = {}) {
  const bank = await loadPrompts();
  const rerender = () => renderJournal(container, { param });
  const promptById = new Map(bank.prompts.map((p) => [p.id, p]));

  if (composer) return renderComposer(container, bank, promptById, rerender);
  if (param === 'piste') return renderPiste(container, bank, rerender);
  if (param === 'relire') return renderRead(container, bank, promptById, rerender);
  if (param?.startsWith('p-')) return renderPage(container, param.slice(2), promptById, rerender);
  return renderHome(container, rerender);
}

function lockHeader(sub = 'Un espace juste pour moi.') {
  return `
    <div class="greeting-block">
      <h1 class="greeting-title">Mon jardin intérieur <span class="lock" aria-label="Privé" title="Privé">🔒</span></h1>
      <p class="greeting-date">${esc(sub)}</p>
    </div>`;
}

function renderHome(container, rerender) {
  const pages = loadPages();
  const { draft } = loadExtra();
  const pName = getPartner()?.name;
  container.innerHTML = `
    ${lockHeader()}
    <button class="link-btn back-link" data-back>‹ Mon univers</button>
    <div class="notice-bar">Privé. ${pName ? `${esc(pName)} ne voit` : 'Personne ne voit'} ni ce que tu écris, ni si tu écris, ni quand. Aucune notification.</div>
    ${draft ? `
      <div class="card card-ochre">
        <p class="card-text">Tu as un brouillon${draft.title ? ` : « ${esc(draft.title)} »` : ''}.</p>
        <div class="btn-row">
          <button class="btn btn-primary" data-resume>Le reprendre</button>
          <button class="btn" data-drop-draft>Le supprimer</button>
        </div>
      </div>` : ''}
    <div class="door-grid">
      <button type="button" class="door-tile" data-write>
        <img src="./assets/images/nav-etang.webp" alt="" loading="lazy" />
        <strong>Déposer ce que je vis</strong>
        <span>Écrire librement, sans rien à remplir.</span>
      </button>
      <button type="button" class="door-tile" data-go="piste">
        <img src="./assets/images/jardin-pousses.webp" alt="" loading="lazy" />
        <strong>Une piste de réflexion</strong>
        <span>Une question, si ça t’aide.</span>
      </button>
      <button type="button" class="door-tile" data-go="relire">
        <img src="./assets/images/jardin-arrosoir.webp" alt="" loading="lazy" />
        <strong>Relire mon cheminement</strong>
        <span>${pages.length ? 'Mes pages, quand je veux.' : 'Rien encore, et c’est très bien.'}</span>
      </button>
    </div>
    ${!pages.length && !draft ? '<p class="helper-note" style="text-align:center;">Il n’y a rien à remplir. Cet espace est là quand tu en as envie.</p>' : ''}
  `;
  const $ = (s) => container.querySelector(s);
  $('[data-back]').addEventListener('click', () => { setUniversIntent('mon'); go('#univers'); });
  $('[data-write]').addEventListener('click', () => { composer = { title: '', text: '', promptId: null }; rerender(); });
  container.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(`#jardin-interieur/${b.dataset.go}`)));
  $('[data-resume]')?.addEventListener('click', () => { composer = { ...loadExtra().draft }; rerender(); });
  $('[data-drop-draft]')?.addEventListener('click', () => {
    if (!confirm('Supprimer ce brouillon?')) return;
    saveExtra({ ...loadExtra(), draft: null }); rerender();
  });
}

/* ---------- Écrire ---------- */
function renderComposer(container, bank, promptById, rerender) {
  const prompt = composer.promptId && promptById.get(composer.promptId);
  const canDictate = dictationSupported();
  container.innerHTML = `
    ${lockHeader('Gardé pour toi.')}
    <div class="card card-sage" data-no-refresh>
      <h2 class="card-title">Qu’as-tu envie de déposer?</h2>
      ${prompt ? `
        <div class="composer-prompt">
          <span><strong>Piste :</strong> ${esc(prompt.text)}</span>
          <button class="link-btn" data-drop-prompt>Retirer</button>
        </div>` : ''}
      <label class="field-label" for="jr-title">Titre <span class="helper-note">(facultatif)</span></label>
      <input id="jr-title" class="text-input" type="text" maxlength="120" value="${esc(composer.title || '')}" />
      <label class="field-label" for="jr-text">Ce que je vis</label>
      <div class="dictate-row">
        <textarea id="jr-text" class="text-input" rows="8" maxlength="20000" placeholder="Comme ça vient. Personne d’autre ne le lira.">${esc(composer.text || '')}</textarea>
        ${canDictate ? `<button type="button" class="btn mic-btn" data-dictate aria-label="Dicter">${dictation ? '■ Arrêter' : '🎙️ Dicter'}</button>` : ''}
      </div>
      <p class="helper-note">🔒 Privé.${canDictate ? ' La dictée utilise la reconnaissance vocale de ton téléphone; le texte reste ici.' : ''}</p>
      <div class="btn-row">
        <button class="btn btn-primary" data-save>Enregistrer dans mon jardin</button>
        <button class="btn" data-draft>Garder en brouillon</button>
        <button class="btn" data-cancel>Annuler</button>
      </div>
    </div>`;
  const $ = (s) => container.querySelector(s);
  const read = () => { composer.title = $('#jr-title').value.trim(); composer.text = $('#jr-text').value; };
  const stopDictation = () => { dictation?.stop(); dictation = null; };
  const close = () => { stopDictation(); composer = null; };
  // Ce qui est tapé est gardé en mémoire si on change d'onglet en cours de route (rien n'est enregistré sans un geste).
  $('#jr-title').addEventListener('input', read);
  $('#jr-text').addEventListener('input', read);

  $('[data-drop-prompt]')?.addEventListener('click', () => { read(); composer.promptId = null; rerender(); });
  $('[data-dictate]')?.addEventListener('click', () => {
    read();
    if (dictation) { stopDictation(); rerender(); return; }
    const el = $('#jr-text');
    try {
      dictation = startDictation(el, {
        onEnd: () => { dictation = null; if (composer) { read(); rerender(); } },
        onError: (err) => toast(err === 'not-allowed' ? 'Le micro n’est pas autorisé pour cette appli.' : 'La dictée s’est arrêtée. Tu peux réessayer ou écrire.')
      });
      $('[data-dictate]').textContent = '■ Arrêter';
      el.focus({ preventScroll: true });
    } catch { toast('La dictée n’est pas disponible ici. Le micro du clavier fonctionne aussi.'); }
  });
  $('[data-save]').addEventListener('click', () => {
    read();
    if (!composer.text.trim()) { toast('Écris quelques mots d’abord, ou reviens plus tard.'); $('#jr-text').focus(); return; }
    const pages = loadPages();
    const now = Date.now();
    const p = composer.promptId && promptById.get(composer.promptId);
    if (composer.id) {
      const i = pages.findIndex((x) => x.id === composer.id);
      if (i >= 0) pages[i] = { ...pages[i], title: composer.title, text: composer.text.trim(), promptId: composer.promptId || null, theme: p?.theme || null, updatedAt: now };
    } else {
      pages.unshift({ id: `jrn-${now}`, title: composer.title, text: composer.text.trim(), promptId: composer.promptId || null, theme: p?.theme || null, createdAt: now, updatedAt: now });
    }
    savePages(pages);
    const extra = loadExtra();
    if (extra.draft) saveExtra({ ...extra, draft: null });
    const edited = composer.id;
    close();
    toast('Gardé pour toi.');
    if (edited) go(`#jardin-interieur/p-${edited}`); else { go('#jardin-interieur'); }
  });
  $('[data-draft]').addEventListener('click', () => {
    read();
    if (!composer.text.trim() && !composer.title) { close(); rerender(); return; }
    saveExtra({ ...loadExtra(), draft: { ...composer, savedAt: Date.now() } });
    close();
    toast('Brouillon gardé, pour toi seulement.');
    go('#jardin-interieur');
  });
  $('[data-cancel]').addEventListener('click', () => {
    read();
    if (composer.text.trim() && !composer.id && !confirm('Quitter sans garder? Choisis « Annuler » pour revenir et le garder en brouillon.')) return;
    close(); rerender();
  });
}

/* ---------- Une piste de réflexion ---------- */
function renderPiste(container, bank, rerender) {
  const extra = loadExtra();
  // Les pistes « Prendre du recul » ne sont proposées que si la personne choisit ce thème.
  const pool = bank.prompts.filter((p) => (pisteTheme ? p.theme === pisteTheme : !p.sensitive));
  if (!pisteId || !pool.some((p) => p.id === pisteId)) pisteId = pool[Math.floor(Math.random() * pool.length)]?.id;
  const p = pool.find((x) => x.id === pisteId);
  const kept = extra.kept.map((id) => bank.prompts.find((x) => x.id === id)).filter(Boolean);
  const theme = bank.themes.find((t) => t.id === pisteTheme);
  container.innerHTML = `
    ${lockHeader('Qu’est-ce qui te ferait du bien d’explorer?')}
    <button class="link-btn back-link" data-back>‹ Mon jardin intérieur</button>
    <div class="chips-wrap" aria-label="Thème facultatif">
      <button type="button" class="chip ${!pisteTheme ? 'selected' : ''}" data-theme="" aria-pressed="${!pisteTheme}">Au hasard</button>
      ${bank.themes.map((t) => `<button type="button" class="chip ${pisteTheme === t.id ? 'selected' : ''}" data-theme="${t.id}" aria-pressed="${pisteTheme === t.id}">${esc(t.label)}</button>`).join('')}
    </div>
    ${theme?.sensitive ? '<p class="helper-note">Des questions pour prendre du recul, seulement si tu en as envie. Tu n’as rien à résoudre maintenant.</p>' : ''}
    ${p ? `
      <div class="card card-sage">
        <div class="card-kicker">${esc(bank.themes.find((t) => t.id === p.theme)?.label || '')}</div>
        <h2 class="card-title">${esc(p.text)}</h2>
        <div class="btn-row">
          <button class="btn btn-primary" data-write>Écrire à partir de cette piste</button>
          <button class="btn" data-other>Une autre piste</button>
        </div>
        <div class="inspiration-links">
          <button class="link-btn" data-keep aria-pressed="${extra.kept.includes(p.id)}">${extra.kept.includes(p.id) ? 'Gardée ✓' : 'Garder cette piste'}</button>
          <button class="link-btn" data-moment>Prendre un moment sans écrire</button>
          <button class="link-btn" data-free>Écrire librement</button>
          <button class="link-btn" data-back2>Pas maintenant</button>
        </div>
      </div>` : ''}
    ${kept.length ? `
      <h3 class="section-heading">Pistes gardées</h3>
      <div class="card">
        ${kept.map((k) => `
          <div class="idea-row">
            <span class="card-text" style="margin:0;">${esc(k.text)}</span>
            <span class="btn-row" style="flex-wrap:nowrap;">
              <button class="btn" data-write-kept="${k.id}">Écrire</button>
              <button class="link-btn" data-unkeep="${k.id}">Retirer</button>
            </span>
          </div>`).join('')}
      </div>` : ''}
  `;
  const $ = (s) => container.querySelector(s);
  const back = () => go('#jardin-interieur');
  $('[data-back]').addEventListener('click', back);
  $('[data-back2]')?.addEventListener('click', back);
  container.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => { pisteTheme = b.dataset.theme || null; pisteId = null; rerender(); }));
  $('[data-other]')?.addEventListener('click', () => {
    const others = pool.filter((x) => x.id !== pisteId);
    pisteId = others[Math.floor(Math.random() * others.length)]?.id || pisteId;
    rerender();
  });
  $('[data-write]')?.addEventListener('click', () => { composer = { title: '', text: '', promptId: p.id }; rerender(); });
  $('[data-free]')?.addEventListener('click', () => { composer = { title: '', text: '', promptId: null }; rerender(); });
  $('[data-moment]')?.addEventListener('click', () => toast('Prends ton temps. Rien n’est enregistré.', { duration: 4000 }));
  $('[data-keep]')?.addEventListener('click', () => {
    const x = loadExtra();
    x.kept = x.kept.includes(p.id) ? x.kept.filter((id) => id !== p.id) : [p.id, ...x.kept].slice(0, 30);
    saveExtra(x); rerender();
  });
  container.querySelectorAll('[data-write-kept]').forEach((b) => b.addEventListener('click', () => { composer = { title: '', text: '', promptId: b.dataset.writeKept }; rerender(); }));
  container.querySelectorAll('[data-unkeep]').forEach((b) => b.addEventListener('click', () => { const x = loadExtra(); x.kept = x.kept.filter((id) => id !== b.dataset.unkeep); saveExtra(x); rerender(); }));
}

/* ---------- Relire ---------- */
function renderRead(container, bank, promptById, rerender) {
  const pages = loadPages();
  const q = search.trim().toLowerCase();
  const shown = pages.filter((p) => (!readTheme || p.theme === readTheme) && (!q || `${p.title} ${p.text}`.toLowerCase().includes(q)));
  const themesUsed = bank.themes.filter((t) => pages.some((p) => p.theme === t.id));
  container.innerHTML = `
    ${lockHeader('Mes pages')}
    <button class="link-btn back-link" data-back>‹ Mon jardin intérieur</button>
    ${pages.length ? `
      <input id="jr-search" class="text-input" type="search" placeholder="Chercher dans mes pages (facultatif)" value="${esc(search)}" />
      ${themesUsed.length ? `<div class="chips-wrap">
        <button type="button" class="chip ${!readTheme ? 'selected' : ''}" data-rtheme="">Toutes</button>
        ${themesUsed.map((t) => `<button type="button" class="chip ${readTheme === t.id ? 'selected' : ''}" data-rtheme="${t.id}">${esc(t.label)}</button>`).join('')}
      </div>` : ''}
      ${shown.map((p) => `
        <button type="button" class="card journal-row" data-open="${esc(p.id)}">
          <span class="card-kicker">${esc(fmtDate(p.createdAt))}</span>
          ${p.title ? `<strong>${esc(p.title)}</strong>` : ''}
          <span class="card-text" style="margin:0;">${esc(p.text.length > 160 ? p.text.slice(0, 159) + '…' : p.text)}</span>
        </button>`).join('') || '<p class="helper-note">Aucune page ne correspond.</p>'}
      <div class="btn-row" style="margin-top:8px;"><button class="btn" data-export>Télécharger mes pages (texte)</button></div>
    ` : '<div class="card"><p class="card-text" style="margin:0;">Rien encore. Il n’y a rien à remplir : cet espace est là quand tu en as envie.</p></div>'}
  `;
  const $ = (s) => container.querySelector(s);
  $('[data-back]').addEventListener('click', () => go('#jardin-interieur'));
  $('#jr-search')?.addEventListener('input', (e) => {
    search = e.target.value;
    e.target.defaultValue = e.target.value; // l'écran peut se redessiner sans attendre
    const pos = e.target.selectionStart;
    rerender().then?.(() => { const el = container.querySelector('#jr-search'); el?.focus(); el?.setSelectionRange(pos, pos); });
  });
  container.querySelectorAll('[data-rtheme]').forEach((b) => b.addEventListener('click', () => { readTheme = b.dataset.rtheme || null; rerender(); }));
  container.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => go(`#jardin-interieur/p-${b.dataset.open}`)));
  $('[data-export]')?.addEventListener('click', () => {
    const txt = pages.map((p) => `${fmtDate(p.createdAt)}${p.title ? ` — ${p.title}` : ''}\n${p.promptId && promptById.get(p.promptId) ? `Piste : ${promptById.get(p.promptId).text}\n` : ''}\n${p.text}\n`).join('\n———\n\n');
    const url = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `mon-jardin-interieur-${new Date().toLocaleDateString('fr-CA')}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
}

function renderPage(container, id, promptById, rerender) {
  const p = loadPages().find((x) => x.id === id);
  if (!p) { go('#jardin-interieur/relire'); return; }
  const prompt = p.promptId && promptById.get(p.promptId);
  const linked = isLinked();
  container.innerHTML = `
    ${lockHeader(fmtDate(p.createdAt))}
    <button class="link-btn back-link" data-back>‹ Mes pages</button>
    <div class="card">
      ${p.title ? `<h2 class="card-title">${esc(p.title)}</h2>` : ''}
      ${prompt ? `<p class="helper-note">Piste : ${esc(prompt.text)}</p>` : ''}
      <div class="journal-text" id="jr-page-text">${esc(p.text)}</div>
      ${p.updatedAt && p.updatedAt !== p.createdAt ? `<p class="helper-note">Modifiée le ${esc(fmtDate(p.updatedAt))}</p>` : ''}
      <div class="btn-row">
        <button class="btn" data-edit>Modifier</button>
        <button class="btn" data-delete>Supprimer</button>
      </div>
    </div>
    ${linked ? `
      <div class="card card-ochre">
        <p class="card-text">Une découverte que tu aimerais partager? Cette page reste privée : tu écris un nouveau mot, vide ou avec un passage que tu choisis.</p>
        <button class="btn" data-share>J’aimerais partager quelque chose</button>
      </div>` : ''}
  `;
  const $ = (s) => container.querySelector(s);
  $('[data-back]').addEventListener('click', () => go('#jardin-interieur/relire'));
  $('[data-edit]').addEventListener('click', () => { composer = { id: p.id, title: p.title || '', text: p.text, promptId: p.promptId }; rerender(); });
  $('[data-delete]').addEventListener('click', () => {
    if (!confirm('Supprimer cette page? Elle sera retirée de tes appareils.')) return;
    savePages(loadPages().filter((x) => x.id !== p.id));
    toast('Page supprimée.');
    go('#jardin-interieur/relire');
  });
  $('[data-share]')?.addEventListener('click', () => openShareSheet(p));
}

/** Choisir explicitement ce qui sera partagé : rien n'est prérempli avec la page entière. */
function openShareSheet(page) {
  document.querySelector('.sheet-backdrop')?.remove();
  const pName = getPartner()?.name || 'ton partenaire';
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Partager une découverte">
      <h2 class="card-title">Une découverte que tu aimerais partager?</h2>
      <p class="helper-note">Ta page reste privée. Écris ce que tu veux partager, ou sélectionne un passage ci-dessous.</p>
      <div class="journal-text journal-source" id="share-source">${esc(page.text)}</div>
      <button class="btn" id="use-selection" type="button">Utiliser le passage sélectionné</button>
      <label class="field-label" for="share-text">Ce que ${esc(pName)} verra</label>
      <textarea id="share-text" class="text-input" rows="4" maxlength="4000" placeholder="Dans tes mots…"></textarea>
      <p class="helper-note">À l’étape suivante, tu confirmeras « Partager ». Retirer un partage plus tard n’efface pas ce qui a déjà été lu.</p>
      <div class="btn-row">
        <button class="btn btn-primary" id="share-continue">Continuer</button>
        <button class="btn" id="share-cancel">Annuler</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const ta = wrap.querySelector('#share-text');
  let lastSel = '';
  const src = wrap.querySelector('#share-source');
  document.addEventListener('selectionchange', function track() {
    if (!wrap.isConnected) { document.removeEventListener('selectionchange', track); return; }
    const s = window.getSelection();
    if (s && s.rangeCount && src.contains(s.anchorNode)) lastSel = s.toString().trim();
  });
  wrap.querySelector('#use-selection').addEventListener('click', () => {
    if (!lastSel) { toast('Sélectionne d’abord quelques mots dans le texte.'); return; }
    ta.value = (ta.value ? `${ta.value}\n` : '') + `« ${lastSel} »`;
  });
  wrap.querySelector('#share-cancel').addEventListener('click', () => wrap.remove());
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  wrap.querySelector('#share-continue').addEventListener('click', () => {
    const text = ta.value.trim();
    if (!text) { toast('Écris ce que tu aimerais partager.'); ta.focus(); return; }
    wrap.remove();
    shareFromJournal(text);
    go('#accueil');
  });
}
