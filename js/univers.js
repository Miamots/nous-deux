/*
 * Nos univers
 *  - Mes trois besoins essentiels : choisis dans la banque des 7 dimensions, à partir d'un exemple, ou écrits librement.
 *  - Ce qui me touche vraiment : jusqu'à 10 cartes parmi les 60 cartes de préférences.
 *  - Quiz : résultats privés; on peut partager seulement ses familles principales.
 *  - Partage élément par élément, privé par défaut. « Ton univers » montre seulement ce que l'autre a partagé.
 * Une préférence ou un besoin partagé informe : il ne vaut jamais accord ni consentement.
 */
import { renderQuiz, getQuizState, FAMILIES } from './quiz.js';
import { esc, loadData, loadJSON, saveJSON, toast } from './utils.js';
import { NEED_REFLECTION_QUESTIONS } from './assistant-ia.js';
import { isLinked, getPartner, partnerItems } from './sync.js';
import { markSeen, feedKey } from './nouveautes.js';
import { dictationSupported, startDictation } from './media.js';

const NEEDS_KEY = 'nous_deux_essential_needs';
const UNIVERS_KEY = 'nous_deux_univers'; // { cards: [], sharedCards: {}, sharedAt: {}, quizShared, quizSharedAt }
const MAX_NEEDS = 3;
const MAX_CARDS = 10;

const DIMENSIONS_BANK = [
  { dimension: 'Sécurité', examples: 'Confiance, stabilité, prévisibilité, sécurité émotionnelle', title: 'Me sentir en sécurité' },
  { dimension: 'Reconnaissance', examples: 'Considération, valorisation, respect, sentiment d’être important', title: 'Me sentir reconnu(e)' },
  { dimension: 'Connexion', examples: 'Appartenance, proximité, complicité, affection', title: 'Me sentir proche de toi' },
  { dimension: 'Soutien', examples: 'Écoute, compréhension, entraide, équité', title: 'Me sentir soutenu(e)' },
  { dimension: 'Autonomie', examples: 'Liberté, espace personnel, respect de son rythme', title: 'Me sentir libre d’être moi-même' },
  { dimension: 'Épanouissement', examples: 'Plaisir, nouveauté, stimulation, créativité', title: 'M’épanouir' },
  { dimension: 'Intimité', examples: 'Tendresse, désir, sentiment d’être choisi, liberté d’exprimer ses limites', title: 'Me sentir choisi(e)' }
];

/** Les trois exemples d'origine, proposés comme points de départ. */
const EXAMPLES = [
  {
    dimension: 'Reconnaissance',
    title: 'Me sentir considéré(e)',
    description: 'Sentir que mes besoins et mon vécu ont une place dans notre relation.',
    self: ['Reconnaître mes propres réussites.', 'Respecter mes aspirations.', 'Exprimer mes besoins sans attendre que l’autre les devine.'],
    couple: ['Te souvenir d’un détail que je t’ai raconté.', 'Me consulter avant une décision qui nous concerne.', 'Reconnaître mes efforts, même ceux qui passent inaperçus.'],
    elsewhere: ['Mes amitiés.', 'Mes occupations significatives.', 'Mes projets professionnels et personnels.'],
    understanding: 'Ce n’est pas nécessairement que tu fasses quelque chose pour moi. J’ai surtout besoin de sentir que tu tiens compte de moi.'
  },
  {
    dimension: 'Soutien',
    title: 'Me sentir soutenu(e)',
    description: 'Sentir que je ne porte pas seul(e) les responsabilités du quotidien.',
    self: ['Demander de l’aide clairement quand j’en ai besoin.', 'Accorder de la valeur à mes limites et à mon énergie.'],
    couple: ['Prendre une initiative sans attendre un rappel.', 'Écouter ce que je vis sans chercher aussitôt une solution.'],
    elsewhere: ['Mon réseau de soutien.', 'Des routines qui allègent mon quotidien.'],
    understanding: 'Savoir qu’on est une équipe m’aide à relâcher la pression.'
  },
  {
    dimension: 'Autonomie',
    title: 'Me sentir libre d’être moi-même',
    description: 'Avoir de l’espace pour mes passions, mes émotions et mes choix.',
    self: ['Protéger des moments pour mes intérêts personnels.', 'Accueillir mes émotions sans jugement.'],
    couple: ['Respecter mon besoin d’espace ou de rythme.', 'T’intéresser à mes projets avec curiosité.'],
    elsewhere: ['Mes loisirs créatifs ou sportifs.', 'Mon appartenance à une communauté.'],
    understanding: 'Chacun a ses propres racines et continue à grandir.'
  }
];

const loadNeeds = () => { const n = loadJSON(NEEDS_KEY, []); return Array.isArray(n) ? n : []; };
const saveNeeds = (list) => saveJSON(NEEDS_KEY, list);
const loadU = () => ({ cards: [], sharedCards: {}, sharedAt: {}, quizShared: false, ...loadJSON(UNIVERS_KEY, {}) });
const saveU = (u) => saveJSON(UNIVERS_KEY, u);
const shortTitle = (t) => String(t).replace(/^Me sentir\s+/i, '').replace(/\(e\)/g, '').replace(/^M’/, '');
const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 8);

let expandedNeedId = null;
let pendingIntent = null;
let editing = null;   // brouillon d'un besoin : { id?, dimension, title, description, self, couple, elsewhere, understanding }
let editorMenus = { dim: false, ex: false }; // menus « Partir d'une dimension / d'un exemple » : fermés par défaut
let dictation = null; // { field, ctl } : dictée en cours

const micBtn = (field) => dictationSupported()
  ? `<button type="button" class="btn mic-btn" data-dictate="${field}" aria-label="Dicter">${dictation?.field === field ? '■ Arrêter' : '🎙️ Dicter'}</button>`
  : '';
let showBank = false;
let showQuestions = false;

/** Arriver dans Nos univers à un endroit précis : 'besoins', 'quiz' ou 'ton-univers'. */
export function setUniversIntent(intent) {
  pendingIntent = intent;
}

function needEditorHTML(partnerName) {
  const d = editing;
  const ex = EXAMPLES.findIndex((e) => e.title === d.fromExample);
  return `
    <div class="card card-sage" id="need-editor" data-no-refresh>
      <h2 class="card-title">${d.id ? 'Modifier ce besoin' : 'Choisir un besoin essentiel'}</h2>

      <label class="field-label" for="ne-title">Mon besoin</label>
      <div class="dictate-row">
        <input id="ne-title" class="text-input" type="text" maxlength="120" value="${esc(d.title || '')}" placeholder="Ex. Me sentir en sécurité" />
        ${micBtn('ne-title')}
      </div>

      <label class="field-label" for="ne-desc">En quelques mots</label>
      <div class="dictate-row">
        <textarea id="ne-desc" class="text-input" rows="2" maxlength="600" placeholder="Écris ou dis-le à ta façon : ce que ce besoin veut dire pour toi.">${esc(d.description || '')}</textarea>
        ${micBtn('ne-desc')}
      </div>

      ${!d.id ? `
        <details class="editor-menu" data-menu="dim" ${editorMenus.dim ? 'open' : ''}>
          <summary>Partir d’une dimension <span class="helper-note">(facultatif)</span>${d.dimension ? ` · <strong>${esc(d.dimension)}</strong>` : ''}</summary>
          <div class="chips-wrap">
            ${DIMENSIONS_BANK.map((b) => `<button type="button" class="chip ${d.dimension === b.dimension ? 'selected' : ''}" data-dim="${esc(b.dimension)}" aria-pressed="${d.dimension === b.dimension}">${esc(b.dimension)}</button>`).join('')}
          </div>
          <p class="helper-note">${d.dimension ? esc(DIMENSIONS_BANK.find((b) => b.dimension === d.dimension)?.examples || '') : 'Une dimension aide à situer ton besoin. Elle remplit seulement ce qui est encore vide.'}</p>
        </details>
        <details class="editor-menu" data-menu="ex" ${editorMenus.ex ? 'open' : ''}>
          <summary>Partir d’un exemple <span class="helper-note">(facultatif)</span>${ex >= 0 ? ` · <strong>${esc(EXAMPLES[ex].title)}</strong>` : ''}</summary>
          <div class="chips-wrap">
            ${EXAMPLES.map((e, i) => `<button type="button" class="chip ${i === ex ? 'selected' : ''}" data-example="${i}">${esc(e.title)}</button>`).join('')}
          </div>
          <p class="helper-note">L’exemple complète ce qui est encore vide; tu peux tout modifier ensuite.</p>
        </details>` : ''}

      <label class="field-label" for="ne-couple">Ce qui me fait du bien dans notre relation <span class="helper-note">(facultatif, une idée par ligne)</span></label>
      <div class="dictate-row"><textarea id="ne-couple" class="text-input" rows="3">${esc((d.couple || []).join('\n'))}</textarea>${micBtn('ne-couple')}</div>
      <label class="field-label" for="ne-self">Ce que je peux cultiver moi-même <span class="helper-note">(facultatif, une idée par ligne)</span></label>
      <div class="dictate-row"><textarea id="ne-self" class="text-input" rows="2">${esc((d.self || []).join('\n'))}</textarea>${micBtn('ne-self')}</div>
      <label class="field-label" for="ne-else">Ce que je peux nourrir ailleurs dans ma vie <span class="helper-note">(facultatif, une idée par ligne)</span></label>
      <div class="dictate-row"><textarea id="ne-else" class="text-input" rows="2">${esc((d.elsewhere || []).join('\n'))}</textarea>${micBtn('ne-else')}</div>
      <label class="field-label" for="ne-und">Ce que j’aimerais que ${esc(partnerName || 'l’autre')} comprenne <span class="helper-note">(facultatif)</span></label>
      <div class="dictate-row"><textarea id="ne-und" class="text-input" rows="2" maxlength="600">${esc(d.understanding || '')}</textarea>${micBtn('ne-und')}</div>

      <p class="helper-note">Privé par défaut. Tu choisiras ensuite si tu le partages.${dictationSupported() ? ' La dictée utilise la reconnaissance vocale de ton téléphone.' : ''}</p>
      <div class="btn-row">
        <button class="btn btn-primary" id="ne-save">Enregistrer</button>
        <button class="btn" id="ne-cancel">Annuler</button>
      </div>
    </div>`;
}

export async function renderUnivers(container) {
  const prefs = await loadData('preferences');
  const prefById = new Map(prefs.map((p) => [p.id, p]));
  const myNeeds = loadNeeds();
  const u = loadU();
  const quiz = getQuizState();
  const quizStarted = Object.keys(quiz.answers || {}).length > 0;
  const quizLabel = quiz.done ? 'Voir mes résultats' : quizStarted ? 'Reprendre le quiz' : 'Commencer le quiz';
  const linked = isLinked();
  const partner = getPartner();
  const pName = partner?.name || '';
  const rerender = () => renderUnivers(container);

  const pNeeds = linked ? partnerItems('need') : [];
  const pPrefs = linked ? partnerItems('pref') : [];
  const pQuiz = linked ? partnerItems('quiz')[0] : null;
  const pHasAny = pNeeds.length || pPrefs.length || pQuiz;

  const shareBtn = (on, attr) => linked
    ? `<button class="btn share-pill ${on ? 'is-shared' : ''}" ${attr} aria-pressed="${on}">${on ? `Partagé avec ${esc(pName)} ✓` : `Partager avec ${esc(pName)}`}</button>`
    : '';

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Nos univers</h1>
      <p class="greeting-date">Une clé pour mieux comprendre ce qui compte profondément pour chacun — sans case à cocher ni tableau de performance.</p>
    </div>

    <div class="card garden-placeholder" style="padding:14px;">
      <img src="./assets/images/deux-arbres.webp" alt="Nos deux arbres" class="hero-trees" style="max-width:190px; margin-bottom:0;" />
    </div>

    <h3 class="section-heading">Nos besoins respectifs</h3>
    <div class="dual-universe-grid">
      <div class="universe-col universe-sage">
        <div class="card-kicker">Mon univers</div>
        <ul class="universe-list">
          ${myNeeds.length ? myNeeds.map((n) => `<li>${esc(shortTitle(n.title))}</li>`).join('') : '<li class="helper-note">À choisir, à ton rythme</li>'}
        </ul>
      </div>
      <div class="universe-col universe-terracotta">
        <div class="card-kicker">${pName ? `L’univers de ${esc(pName)}` : 'Ton univers'}</div>
        <ul class="universe-list">
          ${pNeeds.length ? pNeeds.map((n) => `<li>${esc(shortTitle(n.title))}</li>`).join('')
            : `<li class="helper-note">${linked ? 'Rien de partagé pour l’instant' : 'Reliez vos comptes pour le découvrir'}</li>`}
        </ul>
      </div>
    </div>

    <h3 class="section-heading" id="univers-besoins">Mes trois besoins essentiels</h3>
    ${myNeeds.map((need) => `
      <div class="card">
        <h2 class="card-title">${esc(need.title)}</h2>
        ${need.description ? `<p class="card-text">${esc(need.description)}</p>` : ''}
        <div class="btn-row">
          <button class="btn" data-toggle-need="${esc(need.id)}">${expandedNeedId === need.id ? 'Fermer l’exploration' : 'Explorer les façons de nourrir ce besoin'}</button>
          ${shareBtn(!!need.shared, `data-share-need="${esc(need.id)}"`)}
        </div>
        ${expandedNeedId === need.id ? `
          <div class="need-pillars">
            ${need.self?.length ? `<div class="pillar-box pillar-sage"><div class="pillar-title">Ce que je peux cultiver moi-même</div><ul>${need.self.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
            ${need.couple?.length ? `<div class="pillar-box pillar-terracotta"><div class="pillar-title">Ce qui me fait du bien dans notre relation</div><ul>${need.couple.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
            ${need.elsewhere?.length ? `<div class="pillar-box pillar-ochre"><div class="pillar-title">Ce que je peux nourrir ailleurs dans ma vie</div><ul>${need.elsewhere.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
            ${need.understanding ? `<p class="need-understanding"><strong>Ce que j’aimerais que tu comprennes :</strong> ${esc(need.understanding)}</p>` : ''}
          </div>
          <div class="inspiration-links">
            <button class="link-btn" data-edit-need="${esc(need.id)}">Modifier</button>
            <button class="link-btn" data-remove-need="${esc(need.id)}">Retirer</button>
          </div>
        ` : ''}
      </div>
    `).join('')}
    ${editing ? needEditorHTML(pName) : myNeeds.length < MAX_NEEDS ? `
      <div class="card card-sage">
        <p class="card-text">${myNeeds.length ? `Encore ${MAX_NEEDS - myNeeds.length} besoin${MAX_NEEDS - myNeeds.length > 1 ? 's' : ''} à choisir, si tu veux.` : 'Quels sont les trois besoins qui comptent le plus pour toi en ce moment? Ils peuvent changer avec le temps.'}</p>
        <button class="btn btn-primary" id="btn-add-need">${myNeeds.length ? 'Ajouter un besoin' : 'Choisir mes besoins'}</button>
      </div>` : ''}

    <div class="btn-row" style="margin-bottom:14px;">
      <button id="btn-toggle-bank" class="btn">${showBank ? 'Masquer la banque de besoins' : 'Banque de besoins (7 dimensions)'}</button>
      <button id="btn-toggle-ai-q" class="btn">${showQuestions ? 'Masquer les questions' : 'Questions de réflexion'}</button>
    </div>

    ${showBank ? `
      <div class="card">
        <div class="card-kicker">Banque de besoins pour s’inspirer</div>
        <div class="bank-list">
          ${DIMENSIONS_BANK.map((d) => `
            <div class="bank-row">
              <strong>${d.dimension}</strong>
              <span>${d.examples}</span>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    ${showQuestions ? `
      <div class="card card-sage">
        <div class="card-kicker">Pistes de réflexion facultatives</div>
        <ul class="reflection-list">
          ${NEED_REFLECTION_QUESTIONS.map((q) => `<li>${q}</li>`).join('')}
        </ul>
      </div>
    ` : ''}

    <h3 class="section-heading" id="univers-cartes">Ce qui me touche vraiment</h3>
    <div class="card">
      ${u.cards.length ? `
        <ul class="pref-list">
          ${u.cards.map((id) => prefById.get(id)).filter(Boolean).map((p) => `
            <li class="pref-item">
              <img src="./assets/images/famille-${p.family.toLowerCase()}.webp" alt="" class="family-icon" loading="lazy" />
              <span class="pref-text">${esc(p.text)}</span>
              ${linked ? `<button class="link-btn pref-share ${u.sharedCards[p.id] ? 'is-shared' : ''}" data-share-card="${esc(p.id)}" aria-pressed="${!!u.sharedCards[p.id]}">${u.sharedCards[p.id] ? 'Partagée ✓' : 'Partager'}</button>` : ''}
            </li>`).join('')}
        </ul>
        <div class="btn-row">
          <button class="btn" id="btn-pick-cards">Modifier mes cartes</button>
          ${linked && u.cards.some((id) => !u.sharedCards[id]) ? `<button class="btn" id="btn-share-all-cards">Tout partager avec ${esc(pName)}</button>` : ''}
        </div>
      ` : `
        <p class="card-text">Choisis jusqu’à ${MAX_CARDS} cartes qui te parlent : des gestes, des mots, des attentions qui te touchent vraiment.</p>
        <button class="btn btn-primary" id="btn-pick-cards">Choisir mes cartes</button>
      `}
    </div>

    <div class="card card-sage">
      <h2 class="card-title">Quiz : Ce qui me fait sentir aimé(e)</h2>
      <p class="card-text">12 situations concrètes pour explorer tes 6 familles de connexion. Tes résultats restent privés.</p>
      <div class="btn-row">
        <button id="btn-start-quiz" class="btn btn-primary">${quizLabel}</button>
        ${linked && quiz.done ? shareBtn(!!u.quizShared, 'data-share-quiz="1"').replace(`Partager avec ${esc(pName)}`, `Partager mes familles principales avec ${esc(pName)}`) : ''}
      </div>
    </div>

    ${linked ? `
      <h3 class="section-heading" id="ton-univers">L’univers de ${esc(pName)}</h3>
      ${pHasAny ? `
        ${pNeeds.map((n) => `
          <div class="card from-partner">
            <div class="card-kicker">Un besoin essentiel</div>
            <h2 class="card-title">${esc(n.title)}</h2>
            ${n.text ? `<p class="card-text">${esc(n.text)}</p>` : ''}
            ${n.couple?.length ? `<div class="pillar-box pillar-terracotta"><div class="pillar-title">Ce qui lui fait du bien dans votre relation</div><ul>${n.couple.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
            ${n.understanding ? `<p class="need-understanding"><strong>Ce que ${esc(pName)} aimerait que tu comprennes :</strong> ${esc(n.understanding)}</p>` : ''}
          </div>`).join('')}
        ${pPrefs.length ? `
          <div class="card from-partner">
            <div class="card-kicker">Ce qui touche ${esc(pName)}</div>
            <ul class="pref-list">
              ${pPrefs.map((d) => prefById.get(d.cardId)).filter(Boolean).map((p) => `
                <li class="pref-item">
                  <img src="./assets/images/famille-${p.family.toLowerCase()}.webp" alt="" class="family-icon" loading="lazy" />
                  <span class="pref-text">${esc(p.text)}</span>
                </li>`).join('')}
            </ul>
          </div>` : ''}
        ${pQuiz ? `
          <div class="card from-partner">
            <div class="card-kicker">Ses familles de connexion</div>
            <p class="card-text" style="margin-bottom:0;">${esc(pQuiz.top.map((f) => FAMILIES[f] || f).join(' · '))}</p>
          </div>` : ''}
        <p class="helper-note">Ce que ${esc(pName)} partage informe et inspire. Ce n’est jamais une demande, ni un accord pour un geste.</p>
      ` : `
        <div class="card">
          <p class="card-text" style="margin-bottom:0;">${esc(pName)} n’a encore rien partagé de son univers. Chacun partage à son rythme, quand ça lui tente.</p>
        </div>
      `}
    ` : ''}
  `;

  // Ce qui est affiché de l'univers de l'autre compte comme vu.
  if (linked) markSeen(Object.fromEntries([...pNeeds, ...pPrefs, ...(pQuiz ? [pQuiz] : [])].map((d) => [feedKey(d), d.ts || Date.now()])));

  const $ = (sel) => container.querySelector(sel);

  container.querySelectorAll('[data-toggle-need]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.toggleNeed;
    expandedNeedId = expandedNeedId === id ? null : id;
    rerender();
  }));

  /* ----- Partage des besoins ----- */
  container.querySelectorAll('[data-share-need]').forEach((btn) => btn.addEventListener('click', () => {
    const list = loadNeeds();
    const n = list.find((x) => x.id === btn.dataset.shareNeed);
    if (!n) return;
    n.shared = !n.shared;
    if (n.shared) n.sharedAt = Date.now();
    saveNeeds(list);
    toast(n.shared ? `Partagé avec ${pName}.` : 'Remis en privé.');
    rerender();
  }));

  /* ----- Éditeur de besoin ----- */
  const readEditor = () => {
    if (!editing) return;
    Object.assign(editing, {
      title: $('#ne-title')?.value.trim() || '',
      description: $('#ne-desc')?.value.trim() || '',
      couple: lines($('#ne-couple')?.value),
      self: lines($('#ne-self')?.value),
      elsewhere: lines($('#ne-else')?.value),
      understanding: $('#ne-und')?.value.trim() || ''
    });
  };
  const stopDictation = () => { dictation?.ctl.stop(); dictation = null; };
  container.querySelectorAll('[data-dictate]').forEach((b) => b.addEventListener('click', async () => {
    const field = b.dataset.dictate;
    const wasThis = dictation?.field === field;
    stopDictation();
    readEditor();
    if (wasThis) { rerender(); return; }
    await rerender();
    const el = container.querySelector(`#${field}`);
    try {
      const ctl = startDictation(el, {
        singleLine: field === 'ne-title',
        onEnd: () => { if (dictation?.field === field) { dictation = null; readEditor(); rerender(); } },
        onError: (err) => toast(err === 'not-allowed' ? 'Le micro n’est pas autorisé pour cette appli.' : 'La dictée s’est arrêtée. Tu peux réessayer ou écrire.')
      });
      dictation = { field, ctl };
      container.querySelector(`[data-dictate="${field}"]`).textContent = '■ Arrêter';
      el.focus({ preventScroll: true });
    } catch { toast('La dictée n’est pas disponible ici. Le micro du clavier fonctionne aussi.'); }
  }));
  container.querySelectorAll('.editor-menu').forEach((m) => m.addEventListener('toggle', () => { editorMenus[m.dataset.menu] = m.open; }));

  $('#btn-add-need')?.addEventListener('click', () => {
    editorMenus = { dim: false, ex: false };
    editing = { dimension: '', title: '', description: '', couple: [], self: [], elsewhere: [], understanding: '' };
    rerender();
    requestAnimationFrame(() => $('#need-editor')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  });
  container.querySelectorAll('[data-dim]').forEach((b) => b.addEventListener('click', () => {
    readEditor();
    const dim = DIMENSIONS_BANK.find((d) => d.dimension === b.dataset.dim);
    editing.dimension = dim.dimension;
    if (!editing.title) editing.title = dim.title;
    editorMenus.dim = false; // le menu se referme; on peut le rouvrir
    rerender();
  }));
  container.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => {
    readEditor();
    const e = structuredClone(EXAMPLES[Number(b.dataset.example)]);
    // L'exemple complète seulement ce qui est encore vide.
    const empty = (v) => !v || (Array.isArray(v) && !v.length);
    ['title', 'description', 'understanding', 'couple', 'self', 'elsewhere', 'dimension'].forEach((k) => { if (empty(editing[k])) editing[k] = e[k]; });
    editing.fromExample = e.title;
    editorMenus.ex = false;
    rerender();
  }));
  $('#ne-cancel')?.addEventListener('click', () => { stopDictation(); editing = null; rerender(); });
  $('#ne-save')?.addEventListener('click', () => {
    stopDictation();
    readEditor();
    if (!editing.title) { toast('Donne un nom à ce besoin.'); $('#ne-title')?.focus(); return; }
    if (!editing.description) { toast('Ajoute quelques mots, écrits ou dictés, pour dire ce que ce besoin veut dire pour toi.'); $('#ne-desc')?.focus(); return; }
    delete editing.fromExample;
    const list = loadNeeds();
    if (editing.id) {
      const i = list.findIndex((x) => x.id === editing.id);
      if (i >= 0) list[i] = { ...list[i], ...editing };
    } else {
      if (list.length >= MAX_NEEDS) { toast('Trois besoins au maximum. Retires-en un pour en choisir un autre.'); return; }
      list.push({ ...editing, id: `need-${Date.now()}`, shared: false });
    }
    saveNeeds(list);
    expandedNeedId = editing.id || null;
    editing = null;
    rerender();
  });
  container.querySelectorAll('[data-edit-need]').forEach((b) => b.addEventListener('click', () => {
    const n = loadNeeds().find((x) => x.id === b.dataset.editNeed);
    if (!n) return;
    editing = structuredClone(n);
    rerender();
    requestAnimationFrame(() => $('#need-editor')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }));
  container.querySelectorAll('[data-remove-need]').forEach((b) => b.addEventListener('click', () => {
    if (!confirm('Retirer ce besoin? S’il était partagé, il ne le sera plus.')) return;
    saveNeeds(loadNeeds().filter((x) => x.id !== b.dataset.removeNeed));
    expandedNeedId = null;
    rerender();
  }));

  /* ----- Cartes ----- */
  $('#btn-pick-cards')?.addEventListener('click', () => openCardPicker(prefs, rerender));
  container.querySelectorAll('[data-share-card]').forEach((b) => b.addEventListener('click', () => {
    const cur = loadU();
    const id = b.dataset.shareCard;
    cur.sharedCards[id] = !cur.sharedCards[id];
    if (!cur.sharedCards[id]) delete cur.sharedCards[id];
    else cur.sharedAt = { ...(cur.sharedAt || {}), [id]: Date.now() };
    saveU(cur);
    rerender();
  }));
  $('#btn-share-all-cards')?.addEventListener('click', () => {
    const cur = loadU();
    const now = Date.now();
    cur.cards.forEach((id) => { if (!cur.sharedCards[id]) { cur.sharedCards[id] = true; cur.sharedAt = { ...(cur.sharedAt || {}), [id]: now }; } });
    saveU(cur);
    toast(`Tes cartes sont partagées avec ${pName}.`);
    rerender();
  });

  /* ----- Quiz ----- */
  container.querySelector('[data-share-quiz]')?.addEventListener('click', () => {
    const cur = loadU();
    cur.quizShared = !cur.quizShared;
    if (cur.quizShared) cur.quizSharedAt = Date.now();
    saveU(cur);
    toast(cur.quizShared ? `Tes familles principales sont partagées avec ${pName}. Le détail de tes réponses reste privé.` : 'Remis en privé.');
    rerender();
  });

  $('#btn-toggle-bank')?.addEventListener('click', () => { showBank = !showBank; rerender(); });
  $('#btn-toggle-ai-q')?.addEventListener('click', () => { showQuestions = !showQuestions; rerender(); });
  $('#btn-start-quiz')?.addEventListener('click', () => {
    renderQuiz(container, { onExit: () => { rerender(); window.scrollTo({ top: 0 }); } });
    window.scrollTo({ top: 0 });
  });

  if (pendingIntent) {
    const intent = pendingIntent;
    pendingIntent = null;
    requestAnimationFrame(() => {
      if (intent === 'quiz') $('#btn-start-quiz')?.click();
      if (intent === 'besoins') $('#univers-besoins')?.scrollIntoView({ block: 'start' });
      if (intent === 'ton-univers') ($('#ton-univers') || $('#univers-besoins'))?.scrollIntoView({ block: 'start' });
    });
  }
}

/* ---------- Choisir ses cartes (jusqu'à 10) ---------- */
function openCardPicker(prefs, rerender) {
  document.querySelector('.sheet-backdrop')?.remove();
  const chosen = new Set(loadU().cards);
  const families = [...new Set(prefs.map((p) => p.family))];
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  const draw = () => {
    const scroll = wrap.querySelector('.sheet')?.scrollTop || 0;
    wrap.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Ce qui me touche vraiment">
        <h2 class="card-title">Ce qui me touche vraiment</h2>
        <p class="helper-note">Jusqu’à ${MAX_CARDS} cartes. <strong>${chosen.size} / ${MAX_CARDS}</strong> choisies. Tu peux changer d’idée en tout temps.</p>
        ${families.map((f) => `
          <div class="family-header" style="margin-top:14px;">
            <img src="./assets/images/famille-${f.toLowerCase()}.webp" alt="" class="family-icon" loading="lazy" />
            <div class="card-kicker" style="margin-bottom:0;">${esc(FAMILIES[f] || prefs.find((p) => p.family === f)?.familyLabel || f)}</div>
          </div>
          ${prefs.filter((p) => p.family === f).map((p) => `
            <label class="pref-choice ${chosen.has(p.id) ? 'selected' : ''}">
              <input type="checkbox" data-card="${esc(p.id)}" ${chosen.has(p.id) ? 'checked' : ''} ${!chosen.has(p.id) && chosen.size >= MAX_CARDS ? 'disabled' : ''} />
              <span>${esc(p.text)}</span>
            </label>`).join('')}
        `).join('')}
        <div class="btn-row sheet-actions">
          <button class="btn btn-primary" id="cards-save">Enregistrer</button>
          <button class="btn" id="cards-cancel">Annuler</button>
        </div>
      </div>`;
    wrap.querySelector('.sheet').scrollTop = scroll;
    wrap.querySelectorAll('[data-card]').forEach((c) => c.addEventListener('change', () => {
      if (c.checked) chosen.add(c.dataset.card); else chosen.delete(c.dataset.card);
      draw();
    }));
    wrap.querySelector('#cards-cancel').addEventListener('click', () => wrap.remove());
    wrap.querySelector('#cards-save').addEventListener('click', () => {
      const cur = loadU();
      cur.cards = prefs.map((p) => p.id).filter((id) => chosen.has(id));
      // Une carte retirée n'est plus partagée.
      Object.keys(cur.sharedCards).forEach((id) => { if (!chosen.has(id)) delete cur.sharedCards[id]; });
      saveU(cur);
      wrap.remove();
      rerender();
    });
  };
  draw();
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.appendChild(wrap);
}
