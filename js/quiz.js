import { esc, loadData, loadJSON, saveJSON } from './utils.js';

const QUIZ_KEY = 'nous_deux_quiz';

export const FAMILIES = {
  PAR: 'Paroles et reconnaissance',
  TEM: 'Temps de qualité',
  SOU: 'Soutien concret',
  TEN: 'Tendresse',
  ATT: 'Attentions',
  COM: 'Complicité'
};

function emptyState() {
  return { step: 0, answers: {}, done: false };
}

/**
 * Quiz « Ce qui me fait sentir aimé(e) » : 12 situations, une réponse par situation,
 * résultat par famille. Tout reste privé sur l'appareil.
 */
export async function renderQuiz(container, { onExit } = {}) {
  const questions = await loadData('quiz');
  const state = loadJSON(QUIZ_KEY, emptyState);
  const total = questions.length;

  const save = () => saveJSON(QUIZ_KEY, state);
  const rerender = () => renderQuiz(container, { onExit });

  if (state.done) {
    const counts = Object.fromEntries(Object.keys(FAMILIES).map((f) => [f, 0]));
    Object.values(state.answers).forEach((code) => { if (code in counts) counts[code] += 1; });
    const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ranked[0][1]);
    const top = ranked.filter(([, n]) => n === ranked[0][1]).map(([f]) => FAMILIES[f]);

    container.innerHTML = `
      <div class="notice-bar" data-no-refresh>Tes résultats restent privés. Tu choisis ensuite ce que tu veux partager.</div>
      <div class="card card-sage">
        <div class="card-kicker">Ton portrait du moment</div>
        <h2 class="card-title">${top.length >= 4
          ? 'Tes réponses sont très équilibrées : plusieurs façons d’aimer te touchent autant.'
          : `Ce qui te nourrit le plus : ${esc(top.length > 1 ? top.slice(0, -1).join(', ') + ' et ' + top.at(-1) : top[0])}`}</h2>
        <p class="card-text">Ce n'est pas une étiquette : seulement des pistes pour mieux te comprendre, qui peuvent changer avec le temps.</p>
        ${ranked.map(([f, n]) => `
          <div class="quiz-result-row">
            <img src="./assets/images/famille-${f.toLowerCase()}.webp" alt="" class="family-icon" />
            <div style="flex:1;">
              <div class="helper-note" style="margin-bottom:4px;">${esc(FAMILIES[f])} — ${n}</div>
              <div class="quiz-bar"><span style="width:${(n / max) * 100}%"></span></div>
            </div>
          </div>
        `).join('')}
        <div class="btn-row" style="margin-top:12px;">
          <button id="quiz-restart" class="btn">Refaire le quiz</button>
          <button id="quiz-exit" class="btn btn-primary">Retour à Nos univers</button>
        </div>
      </div>
    `;
    container.querySelector('#quiz-restart').addEventListener('click', () => {
      Object.assign(state, emptyState());
      save();
      rerender();
    });
    container.querySelector('#quiz-exit').addEventListener('click', () => onExit?.());
    return;
  }

  const q = questions[Math.min(state.step, total - 1)];
  const chosen = state.answers[q.id];

  container.innerHTML = `
    <div class="notice-bar" data-no-refresh>Tes réponses du quiz restent privées. Tu choisis ensuite ce que tu veux partager.</div>
    <div class="card">
      <div class="card-kicker">Situation ${state.step + 1} sur ${total} — Comment je me sens aimé(e)</div>
      <div class="quiz-progress"><span style="width:${(state.step / total) * 100}%"></span></div>
      <h2 class="card-title">${esc(q.prompt)}</h2>
      <div class="btn-row" style="flex-direction: column; margin-top: 12px;">
        ${Object.entries(q.options).map(([code, text]) => `
          <button class="btn quiz-option ${chosen === code ? 'selected' : ''}" data-code="${esc(code)}">${esc(text)}</button>
        `).join('')}
      </div>
      <div class="btn-row" style="margin-top:14px; justify-content:space-between;">
        <button id="quiz-prev" class="btn" ${state.step === 0 ? 'disabled' : ''}>Précédente</button>
        <button id="quiz-exit" class="btn">Continuer plus tard</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-code]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.answers[q.id] = btn.dataset.code;
      if (state.step >= total - 1) state.done = true;
      else state.step += 1;
      save();
      rerender();
      container.scrollIntoView({ block: 'start' });
    });
  });
  container.querySelector('#quiz-prev')?.addEventListener('click', () => {
    state.step = Math.max(0, state.step - 1);
    save();
    rerender();
  });
  container.querySelector('#quiz-exit').addEventListener('click', () => onExit?.());
}

export function getQuizState() {
  return loadJSON(QUIZ_KEY, emptyState);
}
