export async function renderQuiz(container) {
  const res = await fetch('./data/quiz.json');
  const questions = await res.json();
  const q = questions[0];

  container.innerHTML = `
    <div class="notice-bar">Tes réponses du quiz restent privées. Tu choisis ensuite ce que tu veux partager.</div>
    <div class="card">
      <div class="card-kicker">${q.id} — Comment je me sens aimé(e)</div>
      <h2 class="card-title">${q.prompt}</h2>
      <div class="btn-row" style="flex-direction: column; margin-top: 12px;">
        ${Object.entries(q.options).map(([code, text]) => `
          <button class="btn" style="text-align: left;" data-code="${code}">${text}</button>
        `).join('')}
      </div>
    </div>
  `;
}
