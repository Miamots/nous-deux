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
import { isLinked, getPartner, partnerItems, partnerMeteo, envelopeExchanges, quizExchanges } from './sync.js';
import { loadDiscoveries, saveDiscoveries, loadQuizBank, setQuizFilter } from './decouvertes.js';
import { loadInspirations, DIMENSION_BOOST } from './suggestions.js';
import { tryIdea } from './accueil.js';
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
let space = 'mon'; // 'mon' | 'toi' | 'nous'

const NEED_LABELS = {
  me_deposer: 'Se déposer', calme: 'Un peu de calme', jaser: 'Jaser', rire_ensemble: 'Rire ensemble', du_soutien: 'Du soutien',
  un_calin: 'Un câlin', bouger: 'Bouger', etre_seul: 'Être seul(e)', cote_a_cote: 'Du temps côte à côte', ne_rien_decider: 'Ne rien décider',
  initiative: 'Que tu prennes une initiative', moment_apres_dodo: 'Un moment après le dodo', relais: 'Disponible pour prendre le relais', legerete: 'De la légèreté'
};
function quizTop(q) {
  if (!q?.done) return [];
  const c = {};
  Object.values(q.answers || {}).forEach((f) => { c[f] = (c[f] || 0) + 1; });
  const max = Math.max(0, ...Object.values(c));
  return max ? Object.keys(c).filter((f) => c[f] === max).sort() : [];
}
let showQuestions = false;

/** Arriver dans Nos univers à un endroit précis : 'mon', 'besoins', 'quiz', 'toi' (ou 'ton-univers'), 'nous'. */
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
  const [prefs, pool] = await Promise.all([loadData('preferences'), loadInspirations()]);
  const prefById = new Map(prefs.map((p) => [p.id, p]));
  const myNeeds = loadNeeds();
  const u = loadU();
  const quiz = getQuizState();
  const quizStarted = Object.keys(quiz.answers || {}).length > 0;
  const quizLabel = quiz.done ? 'Voir mes résultats' : quizStarted ? 'Reprendre le quiz' : 'Commencer le quiz';
  const myTop = quizTop(quiz);
  const linked = isLinked();
  const partner = getPartner();
  const pName = partner?.name || '';
  const rerender = () => renderUnivers(container);

  const pNeeds = linked ? partnerItems('need') : [];
  const pPrefs = linked ? partnerItems('pref') : [];
  const pQuiz = linked ? partnerItems('quiz')[0] : null;
  const pDecs = linked ? partnerItems('decouverte') : [];
  const pm = linked ? partnerMeteo() : null;
  const pHasAny = pNeeds.length || pPrefs.length || pQuiz || pDecs.length;

  if (pendingIntent) {
    if (['ton-univers', 'toi'].includes(pendingIntent)) space = linked ? 'toi' : 'mon';
    else if (['notre', 'nous'].includes(pendingIntent)) space = linked ? 'nous' : 'mon';
    else space = 'mon';
  }
  if (!linked && space !== 'mon') space = 'mon';

  const shareBtn = (on, attr, label) => linked
    ? `<button class="btn share-pill ${on ? 'is-shared' : ''}" ${attr} aria-pressed="${on}">${on ? `Partagé avec ${esc(pName)} ✓` : esc(label || `Partager avec ${pName}`)}</button>`
    : '';
  const prefLi = (p, extra = '') => `
    <li class="pref-item">
      <img src="./assets/images/famille-${p.family.toLowerCase()}.webp" alt="" class="family-icon" loading="lazy" />
      <span class="pref-text">${esc(p.text)}</span>${extra}
    </li>`;
  const tryBtn = (it) => `<button class="btn" data-try="${esc(it.id)}">Ça me tente</button>`;

  /* ---------------- Mon univers ---------------- */
  const sharedNeedsCount = myNeeds.filter((n) => n.shared).length;
  const sharedCardsCount = u.cards.filter((id) => u.sharedCards[id]).length;
  const myDiscoveries = loadDiscoveries();
  const sharedDecCount = myDiscoveries.filter((d) => d.shared).length;
  const monHTML = `
    <h3 class="section-heading" id="univers-besoins">Mes trois besoins essentiels</h3>
    ${myNeeds.map((need) => `
      <div class="card">
        <h2 class="card-title">${esc(need.title)}</h2>
        ${need.description ? `<p class="card-text">${esc(need.description)}</p>` : ''}
        <div class="btn-row">
          <button class="btn" data-toggle-need="${esc(need.id)}">${expandedNeedId === need.id ? 'Fermer' : 'Des pistes pour le nourrir'}</button>
          ${shareBtn(!!need.shared, `data-share-need="${esc(need.id)}"`)}
        </div>
        ${expandedNeedId === need.id ? `
          <div class="need-pillars">
            ${need.self?.length ? `<div class="pillar-box pillar-sage"><div class="pillar-title">Par moi-même</div><ul>${need.self.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
            ${need.couple?.length ? `<div class="pillar-box pillar-terracotta"><div class="pillar-title">Dans notre relation</div><ul>${need.couple.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
            ${need.elsewhere?.length ? `<div class="pillar-box pillar-ochre"><div class="pillar-title">Ailleurs dans ma vie</div><ul>${need.elsewhere.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
            ${need.understanding ? `<p class="need-understanding"><strong>Ce que j’aimerais que tu comprennes :</strong> ${esc(need.understanding)}</p>` : ''}
            ${!need.self?.length && !need.couple?.length && !need.elsewhere?.length ? '<p class="helper-note">Ajoute des pistes avec « Modifier » : par toi-même, dans votre relation ou ailleurs.</p>' : ''}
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

    <h3 class="section-heading" id="univers-cartes">Ce qui me fait du bien</h3>
    <div class="card">
      <div class="card-kicker">Ce qui me touche vraiment</div>
      ${u.cards.length ? `
        <ul class="pref-list">
          ${u.cards.map((id) => prefById.get(id)).filter(Boolean).map((p) => prefLi(p, linked
            ? `<button class="link-btn pref-share ${u.sharedCards[p.id] ? 'is-shared' : ''}" data-share-card="${esc(p.id)}" aria-pressed="${!!u.sharedCards[p.id]}">${u.sharedCards[p.id] ? 'Partagée ✓' : 'Partager'}</button>` : '')).join('')}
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

    <h3 class="section-heading" id="univers-decouvertes">Mes découvertes</h3>
    <div class="card card-with-img quiz-entry">
      <img src="./assets/images/jardin-pousses.webp" alt="" class="card-thumb" />
      <div>
        <h2 class="card-title">Explorer un quiz</h2>
        <p class="card-text">Je me découvre, je te découvre, nous nous découvrons. Pas de score, pas de bonne réponse.</p>
        <button class="btn btn-primary" data-quiz-filter="moi">Voir les quiz</button>
      </div>
    </div>
    ${myDiscoveries.length ? `
      <div class="card">
        <div class="card-kicker">Ce que j’ai reconnu de moi</div>
        ${myDiscoveries.map((d) => `
          <div class="discovery-item">
            <p class="helper-note" style="margin:0;">${esc(d.quizTitle || '')}</p>
            ${d.pistes?.length ? `<ul class="piste-list">${d.pistes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
            ${d.text ? `<p class="card-text">« ${esc(d.text)} »</p>` : ''}
            <div class="btn-row">
              ${shareBtn(!!d.shared, `data-share-dec="${esc(d.id)}"`)}
              <button class="link-btn" data-open-quiz="${esc(d.quizId)}">Revoir</button>
            </div>
          </div>`).join('')}
      </div>` : ''}
    <h3 class="section-heading" style="font-size:1rem;">Mes langages de l’amour</h3>
    <div class="card card-sage">
      <h2 class="card-title">Ce qui me fait sentir aimé(e)</h2>
      ${quiz.done && myTop.length ? `<p class="card-text">${esc(myTop.map((f) => FAMILIES[f] || f).join(' · '))}</p>` : '<p class="card-text">12 situations concrètes pour explorer tes 6 familles de connexion. Tes réponses restent privées.</p>'}
      <div class="btn-row">
        <button id="btn-start-quiz" class="btn btn-primary">${quizLabel}</button>
        ${quiz.done ? shareBtn(!!u.quizShared, 'data-share-quiz="1"', `Partager mes familles principales avec ${pName}`) : ''}
      </div>
    </div>

    <h3 class="section-heading" style="font-size:1rem;">Pour aller plus loin</h3>
    <div class="btn-row" style="margin-bottom:14px;">
      <button id="btn-toggle-bank" class="btn">${showBank ? 'Masquer la banque de besoins' : 'Banque de besoins (7 dimensions)'}</button>
      <button id="btn-toggle-ai-q" class="btn">${showQuestions ? 'Masquer les questions' : 'Questions de réflexion'}</button>
    </div>
    ${showBank ? `
      <div class="card">
        <div class="card-kicker">Banque de besoins pour s’inspirer</div>
        <div class="bank-list">
          ${DIMENSIONS_BANK.map((d) => `<div class="bank-row"><strong>${d.dimension}</strong><span>${d.examples}</span></div>`).join('')}
        </div>
      </div>` : ''}
    ${showQuestions ? `
      <div class="card card-sage">
        <div class="card-kicker">Pistes de réflexion facultatives</div>
        <ul class="reflection-list">${NEED_REFLECTION_QUESTIONS.map((q) => `<li>${q}</li>`).join('')}</ul>
      </div>` : ''}

    <h3 class="section-heading">Mon jardin intérieur</h3>
    <button type="button" class="card card-with-img journal-entry" data-go-route="jardin-interieur">
      <img src="./assets/images/nav-etang.webp" alt="" class="card-thumb" />
      <span>
        <strong class="card-title" style="display:block;">Un espace juste pour moi <span aria-label="Privé">🔒</span></strong>
        <span class="card-text" style="display:block; margin:0;">Déposer ce que je vis, une piste de réflexion, relire. Rien n’est partagé.</span>
      </span>
    </button>

    <h3 class="section-heading">Mes choix de confidentialité et de partage</h3>
    <div class="card privacy-card">
      ${linked ? `
        <ul class="privacy-list">
          <li><span>Mes besoins essentiels</span><strong>${sharedNeedsCount ? `${sharedNeedsCount} sur ${myNeeds.length} partagé${sharedNeedsCount > 1 ? 's' : ''}` : 'Privés'}</strong></li>
          <li><span>Mes cartes de préférences</span><strong>${sharedCardsCount ? `${sharedCardsCount} sur ${u.cards.length} partagée${sharedCardsCount > 1 ? 's' : ''}` : 'Privées'}</strong></li>
          <li><span>Mes langages de l’amour</span><strong>${u.quizShared ? 'Familles principales partagées' : 'Privés'}</strong></li>
          <li><span>Le détail de mes réponses au quiz</span><strong>Toujours privé</strong></li>
          <li><span>Mes découvertes</span><strong>${sharedDecCount ? `${sharedDecCount} sur ${myDiscoveries.length} partagée${sharedDecCount > 1 ? 's' : ''}` : 'Privées'}</strong></li>
          <li><span>Mon jardin intérieur</span><strong>Toujours privé</strong></li>
        </ul>
        <p class="helper-note" style="margin:8px 0 0;">${esc(pName)} voit seulement ce qui est marqué partagé. Tu peux remettre chaque élément en privé en tout temps, avec son bouton.</p>
      ` : '<p class="card-text" style="margin:0;">Tout ton univers reste sur ton compte. Une fois vos comptes reliés, tu choisiras quoi partager, élément par élément.</p>'}
    </div>`;

  /* ---------------- L'univers de l'autre (seulement ce qui est partagé) ---------------- */
  const toiQuizCard = `
    <div class="card card-with-img quiz-entry">
      <img src="./assets/images/jardin-oiseaux.webp" alt="" class="card-thumb" />
      <div>
        <h2 class="card-title">Je te découvre</h2>
        <p class="card-text">Deviner ce qui fait du bien à ${esc(pName)}, puis l’écouter. Une supposition n’est jamais sa préférence.</p>
        <button class="btn" data-quiz-filter="toi">Voir les quiz</button>
      </div>
    </div>`;
  const gestes = pool.filter((i) => i.type === 'gesture');
  const ideasForDimension = (dim) => {
    const buckets = DIMENSION_BOOST[dim] || [];
    return gestes.filter((g) => buckets.includes(g.bucket)).slice(0, 40)
      .map((g) => ({ g, r: (g.id.charCodeAt(3) * 7 + dim.length) % 13 })).sort((a, b) => a.r - b.r).slice(0, 2).map((x) => x.g);
  };
  const toiHTML = linked ? (pHasAny || pm?.needs?.length ? `
    ${pNeeds.length ? `<h3 class="section-heading">Ses besoins essentiels</h3>` : ''}
    ${pNeeds.map((n) => `
      <div class="card from-partner">
        <h2 class="card-title">${esc(n.title)}</h2>
        ${n.text ? `<p class="card-text">${esc(n.text)}</p>` : ''}
        ${n.couple?.length ? `<div class="pillar-box pillar-terracotta"><div class="pillar-title">Ce qui lui fait du bien dans votre relation</div><ul>${n.couple.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
        ${n.understanding ? `<p class="need-understanding"><strong>Ce que ${esc(pName)} aimerait que tu comprennes :</strong> ${esc(n.understanding)}</p>` : ''}
        ${n.dimension && ideasForDimension(n.dimension).length ? `
          <div class="pillar-box pillar-sage">
            <div class="pillar-title">Des pistes pour nourrir ce besoin</div>
            ${ideasForDimension(n.dimension).map((g) => `<div class="idea-row"><div><strong>${esc(g.title)}</strong><br /><span class="helper-note">${esc(g.text)}</span></div>${tryBtn(g)}</div>`).join('')}
          </div>` : ''}
      </div>`).join('')}
    ${pQuiz ? `
      <h3 class="section-heading">Ses langages de l’amour</h3>
      <div class="card from-partner"><p class="card-text" style="margin:0;">${esc(pQuiz.top.map((f) => FAMILIES[f] || f).join(' · '))}</p></div>` : ''}
    ${pPrefs.length ? `
      <h3 class="section-heading">Ses préférences</h3>
      <div class="card from-partner"><ul class="pref-list">${pPrefs.map((d) => prefById.get(d.cardId)).filter(Boolean).map((p) => prefLi(p)).join('')}</ul></div>` : ''}
    ${pm?.needs?.length ? `
      <h3 class="section-heading">Ce qui lui fait du bien</h3>
      <div class="card from-partner">
        <div class="card-kicker">Partagé dans sa météo</div>
        <p class="card-text" style="margin:0;">${esc(pm.needs.map((n) => NEED_LABELS[n] || n).join(' · '))}</p>
      </div>` : ''}
    ${pDecs.length ? `
      <h3 class="section-heading">Ses découvertes</h3>
      <div class="card from-partner">
        ${pDecs.map((d) => `
          <div class="discovery-item">
            <p class="helper-note" style="margin:0;">${esc(d.title || '')}</p>
            ${d.pistes?.length ? `<ul class="piste-list">${d.pistes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
            ${d.text ? `<p class="card-text">« ${esc(d.text)} »</p>` : ''}
          </div>`).join('')}
      </div>` : ''}
    <div class="btn-row"><button class="btn" data-go-route="attentions">Une attention pour ${esc(pName)}</button></div>
    <p class="helper-note">Ce que ${esc(pName)} partage informe et inspire. Ce n’est jamais une demande, ni un accord pour un geste.</p>
    ${toiQuizCard}
  ` : `
    <div class="card"><p class="card-text" style="margin-bottom:0;">${esc(pName)} n’a encore rien partagé de son univers. Chacun partage à son rythme, quand ça lui tente.</p></div>
    ${toiQuizCard}
  `) : '';

  /* ---------------- Notre univers (à partir de ce que chacun a partagé) ---------------- */
  const mine = {
    dims: new Set(myNeeds.filter((n) => n.shared && n.dimension).map((n) => n.dimension)),
    cards: new Set(u.cards.filter((id) => u.sharedCards[id])),
    top: new Set(u.quizShared && quiz.done ? myTop : [])
  };
  const theirs = {
    dims: new Set(pNeeds.map((n) => n.dimension).filter(Boolean)),
    cards: new Set(pPrefs.map((d) => d.cardId)),
    top: new Set(pQuiz?.top || [])
  };
  const inter = (a, b) => [...a].filter((x) => b.has(x));
  const only = (a, b) => [...a].filter((x) => !b.has(x));
  // Différences : seulement dans une catégorie où les deux ont partagé quelque chose (on n'interprète pas une absence).
  const bothDims = mine.dims.size && theirs.dims.size;
  const bothTop = mine.top.size && theirs.top.size;
  const diffDims = bothDims && (only(mine.dims, theirs.dims).length || only(theirs.dims, mine.dims).length);
  const diffTop = bothTop && (only(mine.top, theirs.top).length || only(theirs.top, mine.top).length);
  const commonDims = inter(mine.dims, theirs.dims);
  const commonTop = inter(mine.top, theirs.top);
  const commonCards = inter(mine.cards, theirs.cards);
  const fam = (f) => FAMILIES[f] || f;
  const nousAny = mine.dims.size + mine.cards.size + mine.top.size > 0 && theirs.dims.size + theirs.cards.size + theirs.top.size > 0;
  const revealed = envelopeExchanges().filter((e) => e.revealed).sort((a, b) => (b.revealedAt || 0) - (a.revealedAt || 0));
  const quizBank = linked ? await loadQuizBank().catch(() => ({ quizzes: [] })) : { quizzes: [] };
  const revealedQuizzes = linked ? quizExchanges().filter((x) => x.revealed) : [];
  const quizTitle = (x) => quizBank.quizzes.find((q) => q.id === x.quizId)?.title || x.title || 'Quiz à deux';
  // Pistes : activités reliées à ce que vous avez en commun (sinon à ce que l'un ou l'autre a partagé).
  const focusFams = new Set(commonTop.length ? commonTop : [...mine.top, ...theirs.top, ...[...commonCards].map((c) => c.slice(0, 3))]);
  const focusCards = new Set(commonCards.length ? commonCards : [...mine.cards, ...theirs.cards]);
  const activities = pool.filter((i) => i.type === 'activity')
    .map((a) => ({ a, s: (a.linkedCards.some((c) => focusCards.has(c)) ? 2 : 0) + (a.linkedCards.some((c) => focusFams.has(c.slice(0, 3))) ? 1 : 0) }))
    .filter((x) => x.s > 0).sort((x, y) => y.s - x.s || x.a.id.localeCompare(y.a.id)).slice(0, 3).map((x) => x.a);

  const nousHTML = linked ? `
    ${nousAny ? `
      ${commonDims.length || commonTop.length || commonCards.length ? `
        <h3 class="section-heading">Nos points communs</h3>
        <div class="card card-sage">
          ${commonDims.length ? `<p class="card-text">Un même besoin vous tient à cœur : <strong>${esc(commonDims.join(', '))}</strong>.</p>` : ''}
          ${commonTop.length ? `<p class="card-text">Vous vous sentez aimés de façons semblables : <strong>${esc(commonTop.map(fam).join(', '))}</strong>.</p>` : ''}
          ${commonCards.length ? `<p class="card-text" style="margin-bottom:4px;">Ce qui vous touche tous les deux :</p><ul class="pref-list">${commonCards.map((id) => prefById.get(id)).filter(Boolean).map((p) => prefLi(p)).join('')}</ul>` : ''}
        </div>` : ''}
      ${diffDims || diffTop ? `
        <h3 class="section-heading">Nos différences</h3>
        <div class="card">
          ${diffDims ? `<p class="card-text">Besoins : <strong>toi</strong> ${esc(only(mine.dims, theirs.dims).join(', ') || '—')} · <strong>${esc(pName)}</strong> ${esc(only(theirs.dims, mine.dims).join(', ') || '—')}</p>` : ''}
          ${diffTop ? `<p class="card-text">Langages de l’amour : <strong>toi</strong> ${esc(only(mine.top, theirs.top).map(fam).join(', ') || '—')} · <strong>${esc(pName)}</strong> ${esc(only(theirs.top, mine.top).map(fam).join(', ') || '—')}</p>` : ''}
          <p class="helper-note" style="margin:0;">Deux façons de se sentir bien. Ni mieux ni moins bien : simplement à connaître.</p>
        </div>` : ''}
    ` : `
      <div class="card"><p class="card-text" style="margin:0;">Notre univers se dessine à partir de ce que chacun choisit de partager. Quand vous aurez partagé tous les deux un besoin, des cartes ou vos langages de l’amour, vos points communs et vos différences apparaîtront ici.</p></div>
    `}

    <h3 class="section-heading">Nos découvertes mutuelles</h3>
    <div class="card card-terracotta">
      ${revealed.length ? `
        <p class="card-text">${revealed.length === 1 ? 'Une enveloppe ouverte ensemble' : `${revealed.length} enveloppes ouvertes ensemble`}.</p>
        <ul class="reflection-list">${revealed.slice(0, 3).map((e) => `<li>« ${esc(e.text)} »</li>`).join('')}</ul>` : '<p class="card-text">Vos enveloppes ouvertes ensemble apparaîtront ici.</p>'}
      <div class="btn-row"><button class="btn" data-go-route="enveloppes">${revealed.length ? 'Relire ou ouvrir une enveloppe' : 'Ouvrir une enveloppe ensemble'}</button></div>
    </div>

    <h3 class="section-heading">Nos quiz à deux</h3>
    <div class="card card-with-img quiz-entry">
      <img src="./assets/images/deux-arbres.webp" alt="" class="card-thumb" />
      <div>
        ${revealedQuizzes.length ? `
          <p class="card-text">Découverts ensemble :</p>
          <ul class="reflection-list">${revealedQuizzes.slice(0, 4).map((x) => `<li><button class="link-btn" data-quiz-x="${esc(x.id)}">${esc(quizTitle(x))}</button></li>`).join('')}</ul>`
          : '<p class="card-text">Une même question, chacun répond pour soi. Seulement des nuances à découvrir, aucun pourcentage.</p>'}
        <button class="btn" data-quiz-filter="nous">Nous nous découvrons</button>
      </div>
    </div>

    <h3 class="section-heading">Des pistes pour nourrir notre lien</h3>
    ${activities.length ? activities.map((a) => `
      <div class="card idea-card"><p class="card-text">${esc(a.text)}</p><div class="btn-row">${tryBtn(a)}</div></div>`).join('') : ''}
    <div class="btn-row"><button class="btn" data-go-route="moments">Passer un moment</button></div>
    <p class="helper-note">Aucun score, aucune comparaison : seulement des pistes, à partir de ce que vous avez choisi de partager.</p>
  ` : '';

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Nos univers</h1>
      <p class="greeting-date">Comprendre et découvrir ce qui compte pour chacun — sans case à cocher ni tableau de performance.</p>
    </div>

    <div class="card garden-placeholder" style="padding:14px;">
      <img src="./assets/images/deux-arbres.webp" alt="Nos deux arbres" class="hero-trees" style="max-width:190px; margin-bottom:0;" />
    </div>

    <div class="category-tabs univers-tabs" role="tablist">
      <button class="cat-tab ${space === 'mon' ? 'active' : ''}" data-space="mon" role="tab" aria-selected="${space === 'mon'}">Mon univers</button>
      ${linked ? `
        <button class="cat-tab ${space === 'toi' ? 'active' : ''}" data-space="toi" role="tab" aria-selected="${space === 'toi'}">L’univers de ${esc(pName)}</button>
        <button class="cat-tab ${space === 'nous' ? 'active' : ''}" data-space="nous" role="tab" aria-selected="${space === 'nous'}">Notre univers</button>` : ''}
    </div>
    ${!linked ? '<p class="helper-note">Reliez vos comptes (bouton rond) pour découvrir l’univers de l’autre et le vôtre.</p>' : ''}

    <div id="ton-univers">${space === 'mon' ? monHTML : space === 'toi' ? toiHTML : nousHTML}</div>
  `;


  // Ce qui est affiché de l'univers de l'autre compte comme vu.
  if (linked && space === 'toi') markSeen(Object.fromEntries([...pNeeds, ...pPrefs, ...pDecs, ...(pQuiz ? [pQuiz] : [])].map((d) => [feedKey(d), d.ts || Date.now()])));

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

  /* ----- v19 : découvertes et quiz ----- */
  container.querySelectorAll('[data-share-dec]').forEach((b) => b.addEventListener('click', () => {
    const list = loadDiscoveries();
    const d = list.find((x) => x.id === b.dataset.shareDec);
    if (!d) return;
    d.shared = !d.shared;
    if (d.shared) d.sharedAt = Date.now(); else delete d.sharedAt;
    saveDiscoveries(list);
    toast(d.shared ? `Partagée avec ${pName}. Tes réponses au quiz restent privées.` : 'Remise en privé.');
    rerender();
  }));
  container.querySelectorAll('[data-quiz-filter]').forEach((b) => b.addEventListener('click', () => { setQuizFilter(b.dataset.quizFilter); location.hash = '#quiz'; }));
  container.querySelectorAll('[data-open-quiz]').forEach((b) => b.addEventListener('click', () => { location.hash = `#quiz/${b.dataset.openQuiz}`; }));
  container.querySelectorAll('[data-quiz-x]').forEach((b) => b.addEventListener('click', () => { location.hash = `#quiz/x-${b.dataset.quizX}`; }));

  $('#btn-toggle-bank')?.addEventListener('click', () => { showBank = !showBank; rerender(); });
  $('#btn-toggle-ai-q')?.addEventListener('click', () => { showQuestions = !showQuestions; rerender(); });
  $('#btn-start-quiz')?.addEventListener('click', () => {
    renderQuiz(container, { onExit: () => { rerender(); window.scrollTo({ top: 0 }); } });
    window.scrollTo({ top: 0 });
  });

  // Changer d'espace, et accès vers les autres sections
  container.querySelectorAll('[data-space]').forEach((b) => b.addEventListener('click', () => {
    if (editing) return toast('Enregistre ou annule ton besoin d’abord.');
    space = b.dataset.space; rerender();
  }));
  container.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => { tryIdea(b.dataset.try); location.hash = '#accueil'; }));
  container.querySelectorAll('[data-go-route]').forEach((b) => b.addEventListener('click', () => { location.hash = `#${b.dataset.goRoute}`; }));

  if (pendingIntent) {
    const intent = pendingIntent;
    pendingIntent = null;
    requestAnimationFrame(() => {
      if (intent === 'quiz') $('#btn-start-quiz')?.click();
      if (intent === 'besoins') $('#univers-besoins')?.scrollIntoView({ block: 'start' });
      if (intent === 'cartes') $('#univers-cartes')?.scrollIntoView({ block: 'start' });
      if (intent === 'decouvertes') $('#univers-decouvertes')?.scrollIntoView({ block: 'start' });
      if (['ton-univers', 'toi', 'notre', 'nous'].includes(intent)) $('.univers-tabs')?.scrollIntoView({ block: 'start' });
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
