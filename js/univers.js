import { renderQuiz, getQuizState } from './quiz.js';
import { esc, loadData, loadJSON } from './utils.js';
import { NEED_REFLECTION_QUESTIONS } from './assistant-ia.js';

const NEEDS_KEY = 'nous_deux_essential_needs';

const DIMENSIONS_BANK = [
  { dimension: 'Sécurité', examples: 'Confiance, stabilité, prévisibilité, sécurité émotionnelle' },
  { dimension: 'Reconnaissance', examples: 'Considération, valorisation, respect, sentiment d’être important' },
  { dimension: 'Connexion', examples: 'Appartenance, proximité, complicité, affection' },
  { dimension: 'Soutien', examples: 'Écoute, compréhension, entraide, équité' },
  { dimension: 'Autonomie', examples: 'Liberté, espace personnel, respect de son rythme' },
  { dimension: 'Épanouissement', examples: 'Plaisir, nouveauté, stimulation, créativité' },
  { dimension: 'Intimité', examples: 'Tendresse, désir, sentiment d’être choisi, liberté d’exprimer ses limites' }
];

const DEFAULT_NEEDS = [
  {
    id: 'n1',
    title: 'Me sentir considéré(e)',
    description: 'Sentir que mes besoins et mon vécu ont une place dans notre relation.',
    self: ['Reconnaître mes propres réussites.', 'Respecter mes aspirations.', 'Exprimer mes besoins sans attendre que l’autre les devine.'],
    couple: ['Te souvenir d’un détail que je t’ai raconté.', 'Me consulter avant une décision qui nous concerne.', 'Reconnaître mes efforts, même ceux qui passent inaperçus.'],
    elsewhere: ['Mes amitiés.', 'Mes occupations significatives.', 'Mes projets professionnels et personnels.'],
    understanding: 'Ce n’est pas nécessairement que tu fasses quelque chose pour moi. J’ai surtout besoin de sentir que tu tiens compte de moi.'
  },
  {
    id: 'n2',
    title: 'Me sentir soutenu(e)',
    description: 'Sentir que je ne porte pas seul(e) les responsabilités du quotidien.',
    self: ['Demander de l’aide clairement quand j’en ai besoin.', 'Accorder de la valeur à mes limites et à mon énergie.'],
    couple: ['Prendre une initiative sans attendre un rappel.', 'Écouter ce que je vis sans chercher aussitôt une solution.'],
    elsewhere: ['Mon réseau de soutien.', 'Des routines qui allègent mon quotidien.'],
    understanding: 'Savoir qu’on est une équipe m’aide à relâcher la pression.'
  },
  {
    id: 'n3',
    title: 'Me sentir libre d’être moi-même',
    description: 'Avoir de l’espace pour mes passions, mes émotions et mes choix.',
    self: ['Protéger des moments pour mes intérêts personnels.', 'Accueillir mes émotions sans jugement.'],
    couple: ['Respecter mon besoin d’espace ou de rythme.', 'T’intéresser à mes projets avec curiosité.'],
    elsewhere: ['Mes loisirs créatifs ou sportifs.', 'Mon appartenance à une communauté.'],
    understanding: 'Chacun a ses propres racines et continue à grandir.'
  }
];

function loadNeeds() {
  return loadJSON(NEEDS_KEY, DEFAULT_NEEDS);
}

let expandedNeedId = null;
let pendingIntent = null;

/** Arriver dans Nos univers à un endroit précis : 'besoins' ou 'quiz'. */
export function setUniversIntent(intent) {
  pendingIntent = intent;
}
let showBank = false;
let showQuestions = false;

export async function renderUnivers(container) {
  const prefs = await loadData('preferences');
  const myNeeds = loadNeeds();
  const quiz = getQuizState();
  const quizStarted = Object.keys(quiz.answers || {}).length > 0;
  const quizLabel = quiz.done ? 'Voir mes résultats' : quizStarted ? 'Reprendre le quiz' : 'Commencer le quiz';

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
          ${myNeeds.map((n) => `<li>${esc(n.title.replace(/^Me sentir\s+/i, '').replace(/\(e\)/g, ''))}</li>`).join('')}
        </ul>
      </div>
      <div class="universe-col universe-terracotta">
        <div class="card-kicker">Ton univers</div>
        <ul class="universe-list">
          <li>Reconnaissance</li>
          <li>Sécurité</li>
          <li>Complicité</li>
        </ul>
      </div>
    </div>
    <p class="helper-note" style="margin-top:6px;">Exemple illustratif. Chacun peut personnaliser et modifier ses trois besoins au fil du temps.</p>

    <h3 class="section-heading" id="univers-besoins">Mes trois besoins essentiels</h3>
    ${myNeeds.map((need) => `
      <div class="card">
        <h2 class="card-title">${esc(need.title)}</h2>
        <p class="card-text">${esc(need.description)}</p>
        <button class="btn" data-toggle-need="${need.id}">
          ${expandedNeedId === need.id ? 'Fermer l’exploration' : 'Explorer les façons de nourrir ce besoin'}
        </button>

        ${expandedNeedId === need.id ? `
          <div class="need-pillars">
            <div class="pillar-box pillar-sage">
              <div class="pillar-title">Ce que je peux cultiver moi-même</div>
              <ul>${need.self.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
            </div>
            <div class="pillar-box pillar-terracotta">
              <div class="pillar-title">Ce qui me fait du bien dans notre relation</div>
              <ul>${need.couple.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
            </div>
            <div class="pillar-box pillar-ochre">
              <div class="pillar-title">Ce que je peux nourrir ailleurs dans ma vie</div>
              <ul>${need.elsewhere.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
            </div>
            <p class="need-understanding"><strong>Ce que j’aimerais que tu comprennes :</strong> ${esc(need.understanding)}</p>
          </div>
        ` : ''}
      </div>
    `).join('')}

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

    <div class="card card-sage">
      <h2 class="card-title">Quiz : Ce qui me fait sentir aimé(e)</h2>
      <p class="card-text">12 situations concrètes pour explorer tes 6 familles de connexion.</p>
      <button id="btn-start-quiz" class="btn btn-primary">${quizLabel}</button>
    </div>

    <h3 class="section-heading">Aperçu des cartes de préférences</h3>
    ${Object.values(prefs.reduce((acc, p) => { acc[p.family] ??= p; return acc; }, {})).map((p) => `
      <div class="card">
        <div class="family-header">
          <img src="./assets/images/famille-${(p.family || 'par').toLowerCase()}.webp" alt="" loading="lazy" class="family-icon" />
          <div class="card-kicker" style="margin-bottom:0;">${esc(p.id)} • ${esc(p.familyLabel || p.family)}</div>
        </div>
        <p class="card-text" style="margin-bottom:0;">${esc(p.text)}</p>
      </div>
    `).join('')}
  `;

  container.querySelectorAll('[data-toggle-need]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleNeed;
      expandedNeedId = expandedNeedId === id ? null : id;
      renderUnivers(container);
    });
  });

  container.querySelector('#btn-toggle-bank')?.addEventListener('click', () => {
    showBank = !showBank;
    renderUnivers(container);
  });

  container.querySelector('#btn-toggle-ai-q')?.addEventListener('click', () => {
    showQuestions = !showQuestions;
    renderUnivers(container);
  });

  container.querySelector('#btn-start-quiz')?.addEventListener('click', () => {
    renderQuiz(container, { onExit: () => { renderUnivers(container); window.scrollTo({ top: 0 }); } });
    window.scrollTo({ top: 0 });
  });

  if (pendingIntent) {
    const intent = pendingIntent;
    pendingIntent = null;
    requestAnimationFrame(() => {
      if (intent === 'quiz') container.querySelector('#btn-start-quiz')?.click();
      if (intent === 'besoins') container.querySelector('#univers-besoins')?.scrollIntoView({ block: 'start' });
    });
  }
}
