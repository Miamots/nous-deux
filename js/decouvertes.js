/*
 * v19 — Découvertes : la collection de quiz de Nos univers (route #quiz, #quiz/UQ04, #quiz/x-<id>).
 *
 *  - « Je me découvre » (UQ01–UQ09, + le quiz d'origine Q01–Q12) : réponses et synthèse privées.
 *    Une découverte n'existe que si la personne la confirme dans ses mots; la publier est un second choix, distinct.
 *  - « Je te découvre » (UQ10–UQ12) et « Nous nous découvrons » (UQ13–UQ15) :
 *      · De vive voix : rien n'est enregistré, aucun score.
 *      · Chacun de notre côté : seulement si les règles serveur des quiz à deux répondent (quizAsyncAvailable).
 *        Réponses cachées jusqu'au dévoilement accepté par les deux, vérifié par Firestore.
 *  - Une réponse supposée sur l'autre ne devient jamais une de ses préférences. Aucun pourcentage, aucun classement
 *    sous trois réponses, aucun compteur de quiz « à faire ».
 */
import { esc, loadData, loadJSON, saveJSON, toast } from './utils.js';
import { renderQuiz, getQuizState } from './quiz.js';
import {
  isLinked, getPartner, myUid, quizAsyncAvailable, quizExchanges, quizExchange, startQuizExchange,
  saveQuizAnswer, setQuizReady, withdrawQuizAnswer, cancelQuizExchange, revealedQuizAnswers
} from './sync.js';
import { addCustomEnvie } from './suggestions.js';
import { setUniversIntent } from './univers.js';

const ATTEMPTS_KEY = 'nous_deux_quiz_tentatives'; // { UQ04: tentative, 'x:<id>': brouillon d'un quiz à deux }
const DISCOVERIES_KEY = 'nous_deux_decouvertes';  // [{ id, quizId, quizTitle, tags, pistes, text, shared, sharedAt }]
const MAX_CHOICES = 2;

const MODES = {
  moi: { label: 'Je me découvre', sub: 'Pour toi. Tes réponses restent privées.' },
  toi: { label: 'Je te découvre', sub: 'Deviner ce qui fait du bien à l’autre, puis l’écouter.' },
  nous: { label: 'Nous nous découvrons', sub: 'Une même question, chacun répond pour soi.' }
};
const ORIGINAL_QUIZ = { id: 'Q', mode: 'moi', title: 'Ce qui me fait sentir aimé(e)', description: '12 situations concrètes pour explorer tes 6 familles de connexion.', duration: '6 min' };

let filter = 'moi';
/** Ouvrir la collection sur un filtre précis (depuis Nos univers). */
export function setQuizFilter(f) { if (MODES[f]) filter = f; }
const screens = {};          // quizId → 'intro' | 'play' | 'synthese' | 'vive'
const vive = {};             // quizId → index de la question affichée de vive voix
const duoAbout = {};         // quizId → 'partner' | 'me' (qui est découvert)
const answerCache = new Map(); // id d'échange → { mine, theirs } (seulement après dévoilement)
const editingExchange = new Set(); // échanges dont je modifie la réponse avant dévoilement

export const loadAttempts = () => loadJSON(ATTEMPTS_KEY, {});
const saveAttempts = (a) => saveJSON(ATTEMPTS_KEY, a);
export const loadDiscoveries = () => { const d = loadJSON(DISCOVERIES_KEY, []); return Array.isArray(d) ? d : []; };
export const saveDiscoveries = (list) => saveJSON(DISCOVERIES_KEY, list);

let bankPromise = null;
export function loadQuizBank() {
  if (!bankPromise) bankPromise = loadData('decouvertes').catch((e) => { bankPromise = null; throw e; });
  return bankPromise;
}

/* ---------- Outils ---------- */
const hash = (str) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Ordre des options mélangé, mais stable pour une même tentative. */
function orderFor(q, seed) {
  return [...q.options].map((o) => ({ o, r: hash(`${seed}:${q.id}:${o.code}`) })).sort((a, b) => a.r - b.r).map((x) => x.o);
}
const partnerName = () => getPartner()?.name || 'l’autre';
const listFr = (arr) => (arr.length > 1 ? `${arr.slice(0, -1).join(', ')} et ${arr.at(-1)}` : arr[0] || '');
/** Aller à une route; si on y est déjà, la redessiner (le hash ne change pas). */
const go = (h) => { if (location.hash === h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };

function newAttempt(quiz) {
  return { quizId: quiz.id, version: quiz.version || 1, startedAt: Date.now(), updatedAt: Date.now(), step: 0, answers: {}, done: false };
}
const answered = (a) => a && !a.s && ((a.c && a.c.length) || a.o || a.u);
const usable = (a) => a && !a.s && a.c && a.c.length;

/* ---------- Route ---------- */
export async function renderDecouvertes(container, { param } = {}) {
  const bank = await loadQuizBank();
  const byId = new Map(bank.quizzes.map((q) => [q.id, q]));
  const rerender = () => renderDecouvertes(container, { param });

  if (param === 'Q') {
    // Le quiz d'origine (12 situations) reste intact : même écran, mêmes données.
    return renderQuiz(container, { onExit: () => go('#quiz') });
  }
  if (param?.startsWith('x-')) return renderExchange(container, bank, param.slice(2), rerender);
  const quiz = param && byId.get(param);
  if (quiz) return renderQuizPage(container, quiz, rerender);
  return renderCollection(container, bank);
}

/* ---------- Collection ---------- */
function renderCollection(container, bank) {
  const attempts = loadAttempts();
  const orig = getQuizState();
  const linked = isLinked();
  const list = [...(filter === 'moi' ? [ORIGINAL_QUIZ] : []), ...bank.quizzes.filter((q) => q.mode === filter)];
  const statusOf = (q) => {
    if (q.id === 'Q') return orig.done ? 'Revoir mes résultats' : Object.keys(orig.answers || {}).length ? 'Reprendre' : 'Commencer';
    if (q.mode !== 'moi') return 'Ouvrir';
    const a = attempts[q.id];
    if (!a) return 'Commencer';
    return a.done ? 'Revoir ma synthèse' : 'Reprendre';
  };
  const exchanges = linked ? quizExchanges() : [];
  const me = myUid();

  container.innerHTML = `
    <div class="greeting-block">
      <h1 class="greeting-title">Nos découvertes</h1>
      <p class="greeting-date">Des quiz pour se découvrir, à son rythme. Pas de bonne réponse, pas de score : seulement des pistes.</p>
    </div>
    <button class="link-btn back-link" data-back>‹ Nos univers</button>

    <div class="category-tabs quiz-filters" role="tablist" aria-label="Type de découverte">
      ${Object.entries(MODES).map(([k, m]) => `<button class="cat-tab ${filter === k ? 'active' : ''}" role="tab" aria-selected="${filter === k}" data-filter="${k}">${esc(m.label)}</button>`).join('')}
    </div>
    <p class="helper-note section-sub">${esc(MODES[filter].sub)}${filter !== 'moi' && !linked ? ' À vivre de vive voix; reliez vos comptes pour répondre aussi chacun de votre côté.' : ''}</p>

    ${filter !== 'moi' && exchanges.length ? `
      <h3 class="section-heading">À deux, en ce moment</h3>
      ${exchanges.filter((x) => (bank.quizzes.find((q) => q.id === x.quizId)?.mode) === filter).map((x) => exchangeRow(x, bank, me)).join('')}
    ` : ''}

    <div class="quiz-collection">
      ${list.map((q) => `
        <button type="button" class="card quiz-card" data-open="${esc(q.id)}">
          <img src="./assets/images/${q.mode === 'moi' ? 'jardin-pousses' : q.mode === 'toi' ? 'jardin-oiseaux' : 'deux-arbres'}.webp" alt="" class="card-thumb" loading="lazy" />
          <span class="quiz-card-text">
            <span class="card-kicker">${esc(MODES[q.mode].label)} · ${esc(q.duration || '5 min')}</span>
            <strong class="quiz-card-title">${esc(q.title)}</strong>
            <span class="helper-note">${esc(q.description || '')}</span>
            <span class="quiz-card-cta">${esc(statusOf(q))} ›</span>
          </span>
        </button>`).join('')}
    </div>
    <p class="helper-note">Ces quiz sont exploratoires : ni test, ni diagnostic. Ce qui te ressemble aujourd’hui peut changer demain.</p>
  `;
  container.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.filter; renderCollection(container, bank); }));
  container.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => go(`#quiz/${b.dataset.open}`)));
  container.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => go(`#quiz/x-${b.dataset.x}`)));
  container.querySelector('[data-back]')?.addEventListener('click', () => { setUniversIntent('decouvertes'); go('#univers'); });
}

function exchangeStatus(x, me) {
  const p = getPartner();
  if (x.revealed) return 'Vos réponses sont prêtes à être découvertes';
  if (!x.answered?.[me]) return x.from === me ? 'À toi de répondre' : `${esc(p?.name || 'L’autre')} te propose ce quiz`;
  if (!x.ready?.[me]) return 'Tes réponses sont envoyées, cachées. Tu choisiras quand dévoiler.';
  return 'Tes réponses sont prêtes. Rien ne s’ouvre sans l’accord de chacun.';
}
function exchangeRow(x, bank, me) {
  const q = bank.quizzes.find((z) => z.id === x.quizId);
  return `
    <button type="button" class="card card-sage exchange-row" data-x="${esc(x.id)}">
      <span class="card-kicker">${esc(q?.title || x.title || 'Quiz à deux')}</span>
      <span class="card-text" style="margin:0;">${exchangeStatus(x, me)}</span>
    </button>`;
}

/* ---------- Page d'un quiz ---------- */
function renderQuizPage(container, quiz, rerender) {
  const screen = screens[quiz.id] || (quiz.mode === 'moi' && loadAttempts()[quiz.id]?.done ? 'synthese' : 'intro');
  if (quiz.mode === 'moi') {
    if (screen === 'play') return renderPlayer(container, quiz, { role: 'moi', storeKey: quiz.id, onDone: () => { screens[quiz.id] = 'synthese'; rerender(); }, onExit: () => { screens[quiz.id] = 'intro'; go('#quiz'); } });
    if (screen === 'synthese') return renderSynthesis(container, quiz, rerender);
    return renderIntroSolo(container, quiz, rerender);
  }
  if (screen === 'vive') return renderVive(container, quiz, rerender);
  return renderDuoSheet(container, quiz, rerender);
}

function renderIntroSolo(container, quiz, rerender) {
  const a = loadAttempts()[quiz.id];
  const started = a && Object.keys(a.answers || {}).length > 0;
  container.innerHTML = `
    <button class="link-btn back-link" data-back>‹ Nos découvertes</button>
    <div class="card card-sage card-with-img">
      <img src="./assets/images/jardin-pousses.webp" alt="" class="card-thumb" />
      <div>
        <div class="card-kicker">Je me découvre · ${esc(quiz.duration)}</div>
        <h2 class="card-title">${esc(quiz.title)}</h2>
        <p class="card-text">${esc(quiz.description)}</p>
      </div>
    </div>
    <div class="card">
      <ul class="reflection-list">
        <li>8 questions. Jusqu’à deux réponses si ça te ressemble mieux, jamais obligatoire.</li>
        <li>« Ça dépend / Autre » et « Passer » sont toujours possibles.</li>
        <li>Tu peux sortir et reprendre à tout moment.</li>
        <li>Tes réponses et ta synthèse restent privées. Rien n’est partagé sans ton choix.</li>
      </ul>
      ${quiz.note ? `<p class="helper-note">${esc(quiz.note.replace(/^Ne pas déduire automatiquement mes trois besoins\.?/, 'Ce quiz ne modifie pas tes trois besoins essentiels.').replace(/^Ne présume pas de ce que l'autre souhaite recevoir\.?/, 'Ce quiz parle de tes façons de donner, pas de ce que l’autre souhaite recevoir.'))}</p>` : ''}
      <div class="btn-row">
        <button class="btn btn-primary" data-start>${started ? 'Reprendre' : 'Commencer'}</button>
        ${started ? '<button class="btn" data-restart>Recommencer</button>' : ''}
      </div>
    </div>`;
  container.querySelector('[data-back]').addEventListener('click', () => go('#quiz'));
  container.querySelector('[data-start]').addEventListener('click', () => {
    const all = loadAttempts();
    if (!all[quiz.id]) { all[quiz.id] = newAttempt(quiz); saveAttempts(all); }
    screens[quiz.id] = 'play'; rerender();
  });
  container.querySelector('[data-restart]')?.addEventListener('click', () => {
    if (!confirm('Recommencer? Tes réponses actuelles à ce quiz seront effacées (tes découvertes gardées restent).')) return;
    const all = loadAttempts(); all[quiz.id] = newAttempt(quiz); saveAttempts(all);
    screens[quiz.id] = 'play'; rerender();
  });
}

/* ---------- Le lecteur de questions (privé : solo, ou brouillon d'un quiz à deux) ---------- */
function renderPlayer(container, quiz, { role, storeKey, onDone, onExit, finishLabel }) {
  const all = loadAttempts();
  const att = all[storeKey] || (all[storeKey] = newAttempt(quiz));
  const total = quiz.questions.length;
  att.step = Math.min(Math.max(0, att.step || 0), total - 1);
  const q = quiz.questions[att.step];
  const ans = att.answers[q.id] || {};
  const choices = ans.c || [];
  const prompt = role === 'devine' ? (q.promptGuess || q.prompt) : q.prompt;
  const opts = orderFor(q, att.startedAt);
  const pName = partnerName();
  const save = () => { att.updatedAt = Date.now(); all[storeKey] = att; saveAttempts(all); };

  container.innerHTML = `
    <div data-no-refresh>
      <div class="notice-bar">${role === 'devine' ? `Tu devines pour ${esc(pName)}. Une supposition n’est jamais sa préférence.` : role === 'moi' && quiz.mode === 'toi' ? 'Tu réponds pour toi. Rien n’est montré avant le dévoilement accepté par vous deux.' : 'Tes réponses restent privées.'}</div>
      <div class="card quiz-player">
        <div class="card-kicker">Question ${att.step + 1} sur ${total} — ${esc(quiz.title)}</div>
        <div class="quiz-progress"><span style="width:${(att.step / total) * 100}%"></span></div>
        <h2 class="card-title">${esc(prompt)}</h2>
        <p class="helper-note">Jusqu’à deux réponses, si ça te ressemble mieux.</p>
        <div class="quiz-options">
          ${opts.map((o) => {
            const on = choices.includes(o.code);
            const full = !on && choices.length >= MAX_CHOICES;
            return `<button type="button" class="btn quiz-option ${on ? 'selected' : ''}" data-code="${esc(o.code)}" aria-pressed="${on}" ${full ? 'disabled' : ''}>${esc(o.text)}</button>`;
          }).join('')}
        </div>
        <div class="chips-wrap quiz-extra">
          <button type="button" class="chip ${ans.o ? 'selected' : ''}" data-other aria-pressed="${!!ans.o}">Ça dépend / Autre</button>
          ${role === 'devine' ? `<button type="button" class="chip ${ans.u ? 'selected' : ''}" data-unknown aria-pressed="${!!ans.u}">Je ne sais pas encore</button>` : ''}
        </div>
        ${ans.o ? `
          <label class="field-label" for="quiz-nuance">Une nuance <span class="helper-note">(facultatif${storeKey.startsWith('x:') ? ', reste sur ton appareil' : ''})</span></label>
          <textarea id="quiz-nuance" class="text-input" rows="2" maxlength="300" placeholder="Ce qui te ressemble, dans tes mots…">${esc(ans.n || '')}</textarea>` : ''}
        <div class="btn-row quiz-nav">
          <button class="btn" data-prev ${att.step === 0 ? 'disabled' : ''}>Précédente</button>
          <button class="btn" data-skip>Passer</button>
          <button class="btn btn-primary" data-next>${att.step >= total - 1 ? esc(finishLabel || 'Terminer') : 'Suivante'}</button>
        </div>
        <div class="inspiration-links">
          <button class="link-btn" data-finish>${esc(finishLabel || 'Terminer maintenant')}</button>
          <button class="link-btn" data-exit>Continuer plus tard</button>
        </div>
      </div>
    </div>`;

  const keepNuance = () => {
    const t = container.querySelector('#quiz-nuance');
    if (t) att.answers[q.id] = { ...(att.answers[q.id] || {}), n: t.value.trim().slice(0, 300) };
  };
  const setAns = (patch) => {
    keepNuance();
    const cur = { ...(att.answers[q.id] || {}), ...patch };
    if ((cur.c && cur.c.length) || cur.o || cur.u) cur.s = false;
    att.answers[q.id] = cur;
    save();
    renderPlayer(container, quiz, { role, storeKey, onDone, onExit, finishLabel });
  };
  const move = (delta) => {
    keepNuance();
    const cur = att.answers[q.id] || {};
    if (delta > 0 && !answered(cur)) att.answers[q.id] = { ...cur, s: true }; // rien choisi : la question est passée
    if (delta > 0 && att.step >= total - 1) { att.done = true; save(); return onDone(); }
    att.step = Math.min(total - 1, Math.max(0, att.step + delta));
    save();
    renderPlayer(container, quiz, { role, storeKey, onDone, onExit, finishLabel });
    container.scrollIntoView({ block: 'start' });
  };

  container.querySelectorAll('[data-code]').forEach((b) => b.addEventListener('click', () => {
    const code = b.dataset.code;
    const c = choices.includes(code) ? choices.filter((x) => x !== code) : [...choices, code].slice(0, MAX_CHOICES);
    setAns({ c, u: false });
  }));
  container.querySelector('[data-other]').addEventListener('click', () => setAns({ o: !ans.o }));
  container.querySelector('[data-unknown]')?.addEventListener('click', () => setAns({ u: !ans.u, c: ans.u ? choices : [] }));
  container.querySelector('[data-prev]').addEventListener('click', () => move(-1));
  container.querySelector('[data-next]').addEventListener('click', () => move(1));
  container.querySelector('[data-skip]').addEventListener('click', () => {
    keepNuance();
    att.answers[q.id] = { s: true };
    if (att.step >= total - 1) { att.done = true; save(); return onDone(); }
    att.step += 1; save();
    renderPlayer(container, quiz, { role, storeKey, onDone, onExit, finishLabel });
  });
  container.querySelector('[data-finish]').addEventListener('click', () => { keepNuance(); att.done = true; save(); onDone(); });
  container.querySelector('[data-exit]').addEventListener('click', () => { keepNuance(); save(); onExit(); });
}

/* ---------- Synthèse individuelle (qualitative, sans pourcentage) ---------- */
export function synthesize(quiz, attempt) {
  const codes = Object.keys(quiz.tags || {});
  const counts = Object.fromEntries(codes.map((c) => [c, 0]));
  let n = 0;
  quiz.questions.forEach((q) => {
    const a = attempt?.answers?.[q.id];
    if (!usable(a)) return;
    n += 1;
    [...new Set(a.c)].forEach((c) => { if (c in counts) counts[c] += 1; }); // au plus une fois par question et par piste
  });
  const present = codes.filter((c) => counts[c] > 0);
  if (n < 3) return { n, ranked: false, top: [], others: present, present };
  const max = Math.max(...present.map((c) => counts[c]));
  const top = present.filter((c) => counts[c] === max);
  if (top.length > 2) return { n, ranked: false, nuanced: true, top: [], others: present, present };
  return { n, ranked: true, top, others: present.filter((c) => !top.includes(c)), present };
}

function renderSynthesis(container, quiz, rerender) {
  const all = loadAttempts();
  const att = all[quiz.id];
  if (!att) { screens[quiz.id] = 'intro'; return rerender(); }
  const syn = synthesize(quiz, att);
  const tag = (c) => quiz.tags[c];
  const discoveries = loadDiscoveries();
  const kept = discoveries.find((d) => d.id === att.discoveryId);
  const keptTags = new Set(kept?.tags || []);
  const unanswered = quiz.questions.filter((q) => !answered(att.answers[q.id])).length;

  const headline = !syn.present.length
    ? 'Pas encore assez de réponses pour dégager des pistes. Tu peux reprendre quand tu veux.'
    : !syn.ranked && syn.n < 3
      ? 'Quelques pistes, sans classement : il y a encore peu de réponses.'
      : syn.nuanced
        ? 'Tes réponses sont nuancées : plusieurs pistes te ressemblent. Ça peut dépendre du moment.'
        : `Dans tes réponses, ${listFr(syn.top.map((c) => tag(c).label))} ${syn.top.length > 1 ? 'ressortent' : 'ressort'}. Ça peut dépendre du moment.`;

  container.innerHTML = `
    <button class="link-btn back-link" data-back>‹ Nos découvertes</button>
    <div class="notice-bar">Ta synthèse reste privée. La partager est un choix séparé, plus tard, si tu en as envie.</div>
    <div class="card card-sage">
      <div class="card-kicker">${esc(quiz.title)}</div>
      <h2 class="card-title">${esc(headline)}</h2>
      ${syn.present.length ? `
        <ul class="piste-list">
          ${(syn.ranked ? syn.top : syn.present).map((c) => `<li><strong>${esc(tag(c).label)}</strong> — ${esc(tag(c).piste)}</li>`).join('')}
        </ul>
        ${syn.ranked && syn.others.length ? `<p class="helper-note">D’autres pistes apparaissent aussi : ${esc(listFr(syn.others.map((c) => tag(c).label)))}.</p>` : ''}
        <p class="card-text">Qu’est-ce qui te ressemble aujourd’hui?</p>` : ''}
      ${unanswered ? `<p class="helper-note">${unanswered === 1 ? 'Une question est passée ou sans réponse' : `${unanswered} questions sont passées ou sans réponse`}. C’est correct ainsi.</p>` : ''}
    </div>

    ${syn.present.length ? `
      <div class="card" id="confirm-card">
        <h3 class="card-title" style="font-size:1.05rem;">Est-ce que tu t’y reconnais?</h3>
        <p class="helper-note">Coche ce qui te ressemble, ou rien. Tu peux aussi l’écrire à ta façon.</p>
        ${syn.present.map((c) => `
          <label class="pref-choice ${keptTags.has(c) ? 'selected' : ''}">
            <input type="checkbox" data-keep="${esc(c)}" ${keptTags.has(c) ? 'checked' : ''} />
            <span>${esc(tag(c).piste)}</span>
          </label>`).join('')}
        <label class="field-label" for="dec-words">Dans mes mots <span class="helper-note">(facultatif)</span></label>
        <textarea id="dec-words" class="text-input" rows="3" maxlength="1000" placeholder="Ex. Le calme m’aide, surtout en fin de semaine.">${esc(kept?.text || '')}</textarea>
        <div class="btn-row">
          <button class="btn btn-primary" data-save-dec>${kept ? 'Mettre à jour ma découverte' : 'Garder cette découverte'}</button>
          ${kept ? '<button class="btn" data-drop-dec>Retirer cette découverte</button>' : ''}
        </div>
        <p class="helper-note">${kept ? (kept.shared ? `Partagée avec ${esc(partnerName())}. Tu peux la remettre en privé dans Mon univers.` : 'Gardée pour toi, dans Mon univers › Mes découvertes.') : 'Elle sera gardée pour toi. Tu choisiras ensuite si tu la partages.'}</p>
      </div>` : ''}

    <div class="btn-row">
      <button class="btn" data-edit>Modifier mes réponses</button>
      <button class="btn" data-restart>Recommencer</button>
      <button class="btn" data-cards>Mes cartes de préférences</button>
    </div>
    <p class="helper-note">Ce n’est ni un test ni un diagnostic. Personne ne devient une étiquette; ces pistes peuvent changer avec le temps.</p>
  `;
  const $ = (s) => container.querySelector(s);
  $('[data-back]').addEventListener('click', () => go('#quiz'));
  $('[data-edit]').addEventListener('click', () => { const a = loadAttempts(); a[quiz.id].step = 0; a[quiz.id].done = false; saveAttempts(a); screens[quiz.id] = 'play'; rerender(); });
  $('[data-restart]').addEventListener('click', () => {
    if (!confirm('Recommencer ce quiz? Tes réponses seront effacées. Une découverte déjà gardée reste dans Mon univers.')) return;
    const a = loadAttempts(); a[quiz.id] = newAttempt(quiz); saveAttempts(a); screens[quiz.id] = 'play'; rerender();
  });
  $('[data-cards]').addEventListener('click', () => { setUniversIntent('cartes'); go('#univers'); });
  container.querySelectorAll('[data-keep]').forEach((c) => c.addEventListener('change', () => c.closest('label').classList.toggle('selected', c.checked)));
  $('[data-save-dec]')?.addEventListener('click', () => {
    const tags = [...container.querySelectorAll('[data-keep]:checked')].map((c) => c.dataset.keep);
    const text = $('#dec-words').value.trim();
    if (!tags.length && !text) { toast('Coche une piste ou écris quelques mots — ou garde tout pour toi, simplement.'); return; }
    const list = loadDiscoveries();
    const a = loadAttempts();
    const rec = { quizId: quiz.id, quizTitle: quiz.title, tags, pistes: tags.map((c) => quiz.tags[c].piste), text, updatedAt: Date.now() };
    const i = list.findIndex((d) => d.id === a[quiz.id].discoveryId);
    if (i >= 0) list[i] = { ...list[i], ...rec };
    else { const id = `dec-${Date.now()}`; list.unshift({ id, ...rec, shared: false }); a[quiz.id].discoveryId = id; saveAttempts(a); }
    saveDiscoveries(list);
    toast(i >= 0 ? 'Découverte mise à jour.' : 'Gardée pour toi.');
    rerender();
  });
  $('[data-drop-dec]')?.addEventListener('click', () => {
    if (!confirm('Retirer cette découverte? Si elle était partagée, elle ne le sera plus.')) return;
    const a = loadAttempts();
    saveDiscoveries(loadDiscoveries().filter((d) => d.id !== a[quiz.id].discoveryId));
    delete a[quiz.id].discoveryId; saveAttempts(a);
    rerender();
  });
}

/* ---------- Quiz à deux : fiche ---------- */
function renderDuoSheet(container, quiz, rerender) {
  const linked = isLinked();
  const asyncOk = quizAsyncAvailable();
  const pName = partnerName();
  const me = myUid();
  const mine = linked ? quizExchanges().filter((x) => x.quizId === quiz.id) : [];
  const about = duoAbout[quiz.id] || 'partner';

  container.innerHTML = `
    <button class="link-btn back-link" data-back>‹ Nos découvertes</button>
    <div class="card card-sage card-with-img">
      <img src="./assets/images/${quiz.mode === 'toi' ? 'jardin-oiseaux' : 'deux-arbres'}.webp" alt="" class="card-thumb" />
      <div>
        <div class="card-kicker">${esc(MODES[quiz.mode].label)} · ${esc(quiz.duration)}</div>
        <h2 class="card-title">${esc(quiz.title)}</h2>
        <p class="card-text">${esc(quiz.description)}</p>
      </div>
    </div>
    <div class="card">
      <h3 class="card-title" style="font-size:1.05rem;">De vive voix</h3>
      <p class="card-text">${quiz.mode === 'toi'
        ? 'L’appli affiche la question. Chacun devine, puis la personne concernée répond librement. Rien n’est enregistré, aucun score.'
        : 'L’appli affiche la question; chacun répond pour soi, à voix haute. Rien n’est enregistré.'}</p>
      <button class="btn btn-primary" data-vive>Commencer de vive voix</button>
    </div>
    ${asyncOk ? `
      <div class="card">
        <h3 class="card-title" style="font-size:1.05rem;">Chacun de notre côté</h3>
        <p class="card-text">Vos réponses restent cachées. Elles s’ouvrent seulement quand vous avez répondu tous les deux et que chacun accepte de les découvrir.</p>
        ${quiz.mode === 'toi' ? `
          <p class="field-label">Qui découvre qui?</p>
          <div class="chips-wrap">
            <button type="button" class="chip ${about === 'partner' ? 'selected' : ''}" data-about="partner" aria-pressed="${about === 'partner'}">Je devine pour ${esc(pName)}</button>
            <button type="button" class="chip ${about === 'me' ? 'selected' : ''}" data-about="me" aria-pressed="${about === 'me'}">${esc(pName)} devine pour moi</button>
          </div>` : ''}
        <button class="btn" data-propose>Proposer à ${esc(pName)}</button>
        <p class="helper-note">${esc(pName)} recevra une invitation. Aucune réponse attendue; tu peux annuler tant que rien n’est dévoilé.</p>
      </div>` : !linked ? `<p class="helper-note">Une fois vos comptes reliés, vous pourrez aussi répondre chacun de votre côté.</p>` : ''}
    ${mine.length ? `<h3 class="section-heading">Vos échanges sur ce quiz</h3>${mine.map((x) => `
      <button type="button" class="card exchange-row" data-x="${esc(x.id)}">
        <span class="card-kicker">${new Date(x.createdAt || Date.now()).toLocaleDateString('fr-CA')}</span>
        <span class="card-text" style="margin:0;">${exchangeStatus(x, me)}</span>
      </button>`).join('')}` : ''}
  `;
  const $ = (s) => container.querySelector(s);
  $('[data-back]').addEventListener('click', () => go('#quiz'));
  $('[data-vive]').addEventListener('click', () => { screens[quiz.id] = 'vive'; vive[quiz.id] = 0; rerender(); });
  container.querySelectorAll('[data-about]').forEach((b) => b.addEventListener('click', () => { duoAbout[quiz.id] = b.dataset.about; rerender(); }));
  container.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => go(`#quiz/x-${b.dataset.x}`)));
  $('[data-propose]')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try {
      const p = getPartner();
      const id = await startQuizExchange({ quizId: quiz.id, mode: quiz.mode, title: quiz.title, about: about === 'me' ? me : p.uid });
      toast(`Proposé à ${pName}.`);
      go(`#quiz/x-${id}`);
    } catch (err) {
      console.warn(err);
      e.currentTarget.disabled = false;
      toast('La proposition n’a pas pu partir. Vous pouvez le vivre de vive voix.');
    }
  });
}

/* ---------- De vive voix : rien n'est stocké ---------- */
function renderVive(container, quiz, rerender) {
  const total = quiz.questions.length;
  const i = Math.min(vive[quiz.id] || 0, total);
  const pName = partnerName();
  if (i >= total) {
    container.innerHTML = `
      <button class="link-btn back-link" data-back>‹ ${esc(quiz.title)}</button>
      <div class="card card-sage">
        <h2 class="card-title">Merci pour ce moment.</h2>
        <p class="card-text">${quiz.mode === 'nous' ? 'Y a-t-il une nuance que tu aimerais expliquer?' : 'Qu’as-tu découvert, ou confirmé, sur l’autre?'} Rien n’a été enregistré.</p>
        <p class="helper-note">Une idée vous tente? Tu peux la garder, pour toi d’abord. Ce n’est pas une tâche.</p>
        <textarea id="vive-idea" class="text-input" rows="2" maxlength="500" placeholder="Une idée à garder (facultatif)…"></textarea>
        <div class="btn-row">
          <button class="btn" data-keep-idea>Garder cette idée</button>
          <button class="btn btn-primary" data-done>Terminer</button>
        </div>
      </div>`;
    container.querySelector('[data-back]').addEventListener('click', () => { screens[quiz.id] = 'intro'; rerender(); });
    container.querySelector('[data-done]').addEventListener('click', () => { screens[quiz.id] = 'intro'; go('#quiz'); });
    container.querySelector('[data-keep-idea]').addEventListener('click', () => {
      const text = container.querySelector('#vive-idea').value.trim();
      if (!text) { toast('Écris l’idée en quelques mots d’abord.'); return; }
      addCustomEnvie({ category: 'quiz', title: quiz.title, text });
      container.querySelector('#vive-idea').value = '';
      toast('Gardée dans Mes envies pour plus tard (privé).');
    });
    return;
  }
  const q = quiz.questions[i];
  container.innerHTML = `
    <div data-no-refresh>
      <button class="link-btn back-link" data-back>‹ ${esc(quiz.title)}</button>
      <div class="card quiz-player vive-card">
        <div class="card-kicker">De vive voix · Question ${i + 1} sur ${total}</div>
        ${quiz.mode === 'toi' ? `
          <h2 class="card-title">${esc(q.promptGuess)}</h2>
          <p class="helper-note">La personne devinée répond ensuite à sa façon : « ${esc(q.prompt)} »</p>` : `
          <h2 class="card-title">${esc(q.prompt)}</h2>
          <p class="helper-note">Chacun répond pour soi. Ce sont des préférences, pas des engagements.</p>`}
        <ul class="vive-options">${q.options.map((o) => `<li>${esc(o.text)}</li>`).join('')}<li class="helper-note">Ça dépend, autre chose… ou passer.</li></ul>
        <div class="btn-row quiz-nav">
          <button class="btn" data-prev ${i === 0 ? 'disabled' : ''}>Précédente</button>
          <button class="btn btn-primary" data-next>${i >= total - 1 ? 'Terminer' : 'Suivante'}</button>
        </div>
      </div>
      <p class="helper-note">${quiz.mode === 'toi' ? `Aucune bonne réponse : deviner est une façon de s’intéresser, pas un examen.` : 'Aucun score, aucune comparaison.'}</p>
    </div>`;
  container.querySelector('[data-back]').addEventListener('click', () => { screens[quiz.id] = 'intro'; rerender(); });
  container.querySelector('[data-prev]').addEventListener('click', () => { vive[quiz.id] = Math.max(0, i - 1); rerender(); });
  container.querySelector('[data-next]').addEventListener('click', () => { vive[quiz.id] = i + 1; rerender(); window.scrollTo({ top: 0 }); });
}

/* ---------- Quiz à deux : un échange ---------- */
function payloadFrom(quiz, att, role) {
  const a = {};
  quiz.questions.forEach((q) => {
    const x = att?.answers?.[q.id];
    if (!x) return;
    const out = {};
    if (x.c?.length) out.c = x.c.slice(0, MAX_CHOICES);
    if (x.o) out.o = 1;
    if (x.u) out.u = 1;
    if (x.s || !Object.keys(out).length) out.s = 1;
    a[q.id] = out; // les nuances écrites (x.n) ne quittent jamais l'appareil
  });
  return { v: 1, quizId: quiz.id, role, a };
}

function renderExchange(container, bank, id, rerender) {
  const x = quizExchange(id);
  const quiz = x && bank.quizzes.find((q) => q.id === x.quizId);
  if (!x || !quiz || !isLinked()) {
    container.innerHTML = `
      <button class="link-btn back-link" data-back>‹ Nos découvertes</button>
      <div class="card"><p class="card-text" style="margin:0;">${isLinked() ? 'Cet échange n’est plus disponible (il a peut-être été annulé).' : 'Cet échange est visible une fois vos comptes reliés et connectés.'}</p></div>`;
    container.querySelector('[data-back]').addEventListener('click', () => go('#quiz'));
    return;
  }
  const me = myUid();
  const p = getPartner();
  const pName = p?.name || 'l’autre';
  const role = x.mode === 'nous' ? 'nous' : x.about === me ? 'moi' : 'devine';
  const storeKey = `x:${id}`;
  const iAnswered = !!x.answered?.[me];
  const iReady = !!x.ready?.[me];
  const theyAnswered = !!x.answered?.[p?.uid];

  if (!x.revealed && (!iAnswered || editingExchange.has(id))) {
    return renderPlayer(container, quiz, {
      role, storeKey, finishLabel: 'Terminer mes réponses',
      onExit: () => go('#quiz'),
      onDone: () => renderSendStep(container, quiz, x, role, storeKey, rerender)
    });
  }

  if (!x.revealed) {
    container.innerHTML = `
      <button class="link-btn back-link" data-back>‹ Nos découvertes</button>
      <div class="card card-sage">
        <div class="card-kicker">${esc(quiz.title)} · à deux</div>
        <h2 class="card-title">${iReady ? 'Tes réponses sont prêtes, et cachées.' : 'Tes réponses sont envoyées, et cachées.'}</h2>
        <p class="card-text">${iReady
          ? `Elles s’ouvriront seulement si ${esc(pName)} répond aussi et accepte de les découvrir. Aucune pression : l’absence de réponse ne veut rien dire.`
          : `Rien ne s’ouvre tant que tu n’as pas donné ton accord, ${theyAnswered ? `même si ${esc(pName)} a répondu` : `et ${esc(pName)} non plus`}.`}</p>
        <div class="btn-row">
          ${iReady ? '<button class="btn" data-unready>Retirer mon accord</button>' : '<button class="btn btn-primary" data-ready>J’accepte de découvrir nos réponses</button>'}
          <button class="btn" data-edit>Modifier mes réponses</button>
        </div>
        <div class="inspiration-links">
          <button class="link-btn" data-withdraw>Retirer ma réponse</button>
          <button class="link-btn" data-cancel>Annuler ce quiz à deux</button>
        </div>
      </div>`;
    const $ = (s) => container.querySelector(s);
    $('[data-back]').addEventListener('click', () => go('#quiz'));
    const act = (fn, msg) => async (e) => { e.currentTarget.disabled = true; try { await fn(); if (msg) toast(msg); } catch (err) { console.warn(err); toast('Ça n’a pas fonctionné. Réessaie dans un moment.'); } rerender(); };
    $('[data-ready]')?.addEventListener('click', act(() => setQuizReady(id, true), 'C’est noté.'));
    $('[data-unready]')?.addEventListener('click', act(() => setQuizReady(id, false), 'Accord retiré.'));
    $('[data-edit]').addEventListener('click', () => { editingExchange.add(id); const a = loadAttempts(); if (a[storeKey]) { a[storeKey].step = 0; a[storeKey].done = false; saveAttempts(a); } rerender(); });
    $('[data-withdraw]').addEventListener('click', (e) => { if (confirm('Retirer ta réponse? Elle sera vidée et ton accord retiré.')) act(() => withdrawQuizAnswer(id), 'Ta réponse est retirée.')(e); });
    $('[data-cancel]').addEventListener('click', async () => {
      if (!confirm('Annuler ce quiz à deux? Rien n’a été dévoilé.')) return;
      try { await cancelQuizExchange(id); toast('Annulé.'); go('#quiz'); } catch { toast('L’annulation n’a pas fonctionné.'); }
    });
    return;
  }

  // Dévoilé : les deux réponses, côte à côte, sans compte ni note.
  const cached = answerCache.get(id);
  if (!cached) {
    container.innerHTML = '<p class="helper-note" style="text-align:center; padding:40px 0;">Ouverture…</p>';
    revealedQuizAnswers(id).then((r) => { answerCache.set(id, r || { mine: null, theirs: null }); rerender(); });
    return;
  }
  const labels = role === 'nous' ? ['Ma réponse', `La réponse de ${pName}`]
    : role === 'devine' ? ['Ce que j’imaginais', `Ce que ${pName} a choisi`]
      : [`Ce que ${pName} imaginait`, 'Ce que j’ai choisi'];
  const fmt = (q, a) => {
    if (!a || a.s) return '<span class="helper-note">Passé</span>';
    const parts = (a.c || []).map((c) => esc(q.options.find((o) => o.code === c)?.text || ''));
    if (a.u) parts.push('<span class="helper-note">Je ne sais pas encore</span>');
    if (a.o) parts.push('<span class="helper-note">Ça dépend / Autre</span>');
    return parts.join('<br />') || '<span class="helper-note">Passé</span>';
  };
  const left = role === 'moi' ? cached.theirs : cached.mine;
  const right = role === 'moi' ? cached.mine : cached.theirs;
  const prompt = (q) => (role === 'nous' ? q.prompt : (q.promptGuess || q.prompt));
  const skippedBy = (x) => !x || x.s;
  const shownQs = quiz.questions.filter((q) => !(skippedBy(left?.a?.[q.id]) && skippedBy(right?.a?.[q.id])));
  container.innerHTML = `
    <button class="link-btn back-link" data-back>‹ Nos découvertes</button>
    <div class="card card-sage">
      <div class="card-kicker">${esc(quiz.title)} · découvert ensemble</div>
      <p class="card-text" style="margin:0;">Voici vos réponses, côte à côte. Pas de bonnes réponses, pas de note : seulement de quoi en jaser, si ça vous tente.</p>
    </div>
    ${left?.withdrawn || right?.withdrawn ? '<p class="helper-note">Une réponse a été retirée.</p>' : ''}
    ${shownQs.length < quiz.questions.length ? `<p class="helper-note">${quiz.questions.length - shownQs.length === 1 ? 'Une question passée' : `${quiz.questions.length - shownQs.length} questions passées`} par vous deux n’apparai${quiz.questions.length - shownQs.length === 1 ? 't' : 'ssent'} pas.</p>` : ''}
    ${shownQs.map((q) => `
      <div class="card compare-card">
        <h3 class="compare-q">${esc(prompt(q))}</h3>
        <div class="compare-grid">
          <div><div class="pillar-title">${esc(labels[0])}</div><p class="card-text">${fmt(q, left?.a?.[q.id])}</p></div>
          <div><div class="pillar-title">${esc(labels[1])}</div><p class="card-text">${fmt(q, right?.a?.[q.id])}</p></div>
        </div>
      </div>`).join('')}
    <div class="card">
      <h3 class="card-title" style="font-size:1.05rem;">Ce qu’on aimerait explorer</h3>
      <p class="helper-note">Une idée à garder? Elle reste privée; tu pourras la proposer à ${esc(pName)} si tu veux. Ce n’est pas une tâche.</p>
      <textarea id="x-idea" class="text-input" rows="2" maxlength="500"></textarea>
      <div class="btn-row"><button class="btn" data-keep-idea>Garder cette idée</button></div>
    </div>`;
  container.querySelector('[data-back]').addEventListener('click', () => go('#quiz'));
  container.querySelector('[data-keep-idea]').addEventListener('click', () => {
    const t = container.querySelector('#x-idea');
    if (!t.value.trim()) { toast('Écris l’idée en quelques mots d’abord.'); return; }
    addCustomEnvie({ category: 'quiz', title: quiz.title, text: t.value.trim() });
    t.value = '';
    toast('Gardée dans Mes envies pour plus tard (privé).');
  });
}

function renderSendStep(container, quiz, x, role, storeKey, rerender) {
  const att = loadAttempts()[storeKey];
  const pName = partnerName();
  const answeredCount = quiz.questions.filter((q) => answered(att?.answers?.[q.id])).length;
  container.innerHTML = `
    <div class="card card-sage" data-no-refresh>
      <div class="card-kicker">${esc(quiz.title)} · à deux</div>
      <h2 class="card-title">Prêt·e à envoyer tes réponses?</h2>
      <p class="card-text">${answeredCount ? `Tu as répondu à ${answeredCount} question${answeredCount > 1 ? 's' : ''} sur ${quiz.questions.length}.` : 'Tu as passé toutes les questions; c’est correct aussi.'} Elles resteront cachées jusqu’au dévoilement accepté par vous deux.</p>
      <p class="helper-note">Tes nuances écrites restent sur ton appareil : seuls tes choix sont envoyés.</p>
      <div class="btn-row">
        <button class="btn btn-primary" data-send-ready>Envoyer et accepter le dévoilement</button>
        <button class="btn" data-send>Envoyer, je déciderai plus tard</button>
      </div>
      <div class="inspiration-links">
        <button class="link-btn" data-back>Revoir mes réponses</button>
      </div>
    </div>`;
  const send = (ready) => async (e) => {
    e.currentTarget.disabled = true;
    try {
      await saveQuizAnswer(x.id, payloadFrom(quiz, att, role), { ready });
      editingExchange.delete(x.id);
      toast(ready ? `Envoyé. Rien ne s’ouvre sans l’accord de ${pName}.` : 'Envoyé, et caché.');
      rerender();
    } catch (err) {
      console.warn(err);
      e.currentTarget.disabled = false;
      toast('L’envoi n’a pas fonctionné. Vérifie ta connexion et réessaie.');
    }
  };
  container.querySelector('[data-send-ready]').addEventListener('click', send(true));
  container.querySelector('[data-send]').addEventListener('click', send(false));
  container.querySelector('[data-back]').addEventListener('click', () => {
    const a = loadAttempts(); if (a[storeKey]) { a[storeKey].done = false; a[storeKey].step = 0; saveAttempts(a); }
    editingExchange.add(x.id); rerender();
  });
}

/* ---------- Pour Nos univers ---------- */
/** Quiz « Je me découvre » en cours ou terminés, pour un petit rappel discret (jamais un compteur). */
export function quizIsAnswered(quizId) {
  const a = loadAttempts()[quizId];
  return !!(a && Object.keys(a.answers || {}).length);
}
