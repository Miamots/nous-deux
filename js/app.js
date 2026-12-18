import { renderAccueil } from './accueil.js';
import { renderUnivers } from './univers.js';
import { renderEnveloppes } from './enveloppes.js';
import { renderSouvenirs } from './souvenirs.js';
import { renderJardin } from './jardin.js';
import { renderAttentions, renderMoments } from './liens.js';
import { renderDecouvertes } from './decouvertes.js';
import { renderJournal } from './journal.js';
import { initAuth, getCurrentUser } from './auth.js';
import { accountHTML, bindAccount } from './compte.js';
import { familyContext, setFamilyContext } from './suggestions.js';
import { esc, toast, clearToast } from './utils.js';

const mainEl = document.getElementById('main-content');
const navButtons = document.querySelectorAll('.nav-item');

const routes = {
  accueil: renderAccueil,
  univers: renderUnivers,
  enveloppes: renderEnveloppes,
  souvenirs: renderSouvenirs,
  jardin: renderJardin,
  attentions: renderAttentions, // accès rapides de « Cultiver notre lien » (Aujourd'hui)
  moments: renderMoments,
  quiz: renderDecouvertes,           // v19 : #quiz, #quiz/UQ04, #quiz/x-<échange>
  'jardin-interieur': renderJournal  // v19 : #jardin-interieur, /piste, /relire, /p-<page>
};
const NAV_OF = { attentions: 'accueil', moments: 'accueil', quiz: 'univers', 'jardin-interieur': 'univers' };

let currentTab = 'accueil';
let pendingRefresh = false;

export async function navigate(tab, { scroll = true } = {}) {
  // v19 : une route peut porter un paramètre après « / » (ex. quiz/UQ04, jardin/pause).
  let [base, ...rest] = String(tab || '').split('/');
  let param = rest.join('/') || undefined;
  if (!routes[base]) { base = 'accueil'; param = undefined; }
  tab = param ? `${base}/${param}` : base;
  currentTab = tab;
  pendingRefresh = false;
  clearToast();
  navButtons.forEach((btn) => {
    const active = btn.dataset.tab === (NAV_OF[base] || base);
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
  });
  if (location.hash !== `#${tab}`) history.replaceState(null, '', `#${tab}`);
  try {
    await routes[base](mainEl, { navigate, param });
  } catch (err) {
    console.error(err);
    mainEl.innerHTML = `
      <div class="card card-terracotta">
        <h2 class="card-title">Oups, cette page n'a pas pu se charger</h2>
        <p class="card-text">Vérifie ta connexion puis réessaie.</p>
        <button class="btn btn-primary" id="btn-retry">Réessayer</button>
      </div>`;
    mainEl.querySelector('#btn-retry').addEventListener('click', () => navigate(tab));
  }
  if (scroll) window.scrollTo({ top: 0 });
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => navigate(btn.dataset.tab));
});

/* ---------- Mises à jour ---------- */
let swVersion = '—';
let reloading = false;

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    // updateViaCache:'none' => le navigateur revérifie sw.js à chaque fois, sans cache HTTP.
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const hadController = !!navigator.serviceWorker.controller;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      toast('Une nouvelle version est prête.', {
        action: 'Mettre à jour',
        duration: 0,
        onAction: () => { reloading = true; location.reload(); }
      });
    });

    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type === 'VERSION') swVersion = e.data.version;
    });
    navigator.serviceWorker.ready.then((r) => r.active?.postMessage('GET_VERSION'));

    // Vérifie s'il y a du nouveau quand on revient sur l'appli.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
    return reg;
  } catch {}
}

const swReady = registerServiceWorker();

/* ---------- Panneau profil / réglages ---------- */
const authBtn = document.getElementById('btn-auth');
const updateAuthBtn = () => { authBtn.textContent = (getCurrentUser().displayName || 'V').charAt(0).toUpperCase(); };
updateAuthBtn();

function renderSheetBody(wrap) {
  const user = getCurrentUser();
  const body = wrap.querySelector('.sheet');
  body.innerHTML = `
      <h2 class="card-title">${esc(user.displayName)}</h2>
      <section class="account-section" aria-label="Compte et partenaire">${accountHTML()}</section>
      <label class="share-toggle" style="margin-top:12px;">
        <input type="checkbox" id="ctx-parents" ${familyContext() ? 'checked' : ''} />
        <span>Nous avons des enfants : proposer aussi des inspirations liées à la vie de famille</span>
      </label>
      <p class="helper-note" style="margin-top:12px;">Version : <strong>${esc(swVersion)}</strong></p>
      <div class="btn-row" style="margin-top:12px;">
        <button class="btn" id="btn-check-update">Vérifier les mises à jour</button>
        <button class="btn btn-primary" id="btn-close-sheet">Fermer</button>
      </div>
      <details style="margin-top:16px;">
        <summary class="helper-note" style="cursor:pointer;">Effacer mes données locales</summary>
        <p class="helper-note" style="margin:8px 0;">Supprime de cet appareil météo, notes, gratitudes, histoires et réponses. Si tu es connecté·e, elles reviendront depuis ton compte.</p>
        <button class="btn" id="btn-reset-local">Tout effacer sur cet appareil</button>
      </details>`;
  const close = () => wrap.remove();
  bindAccount(body.querySelector('.account-section'), () => renderSheetBody(wrap));
  body.querySelector('#btn-close-sheet').addEventListener('click', close);
  body.querySelector('#ctx-parents').addEventListener('change', (e) => { setFamilyContext(e.target.checked); refreshCurrent(); });
  body.querySelector('#btn-check-update').addEventListener('click', async () => {
    const reg = await swReady;
    try { await reg?.update(); } catch {}
    close();
    reloading = true;
    location.reload();
  });
  body.querySelector('#btn-reset-local').addEventListener('click', () => {
    if (!confirm('Effacer toutes les données de « Nous deux » sur cet appareil ?')) return;
    Object.keys(localStorage).filter((k) => k.startsWith('nous_deux_')).forEach((k) => localStorage.removeItem(k));
    close();
    location.reload();
  });
}

authBtn.addEventListener('click', () => {
  const existing = document.querySelector('.sheet-backdrop');
  if (existing) { existing.remove(); return; }
  clearToast();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop account-sheet';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Profil et réglages"></div>`;
  document.body.appendChild(wrap);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  renderSheetBody(wrap);
});

/* ---------- Synchronisation : rafraîchir l'écran quand des données arrivent ---------- */
// On ne redessine jamais pendant que la personne écrit : on attend qu'elle ait fini.
const isEditing = () => {
  // Un écran en cours (ex. le quiz) demande de ne pas être redessiné.
  if (mainEl.querySelector('[data-no-refresh]')) return true;
  const a = document.activeElement;
  if (a && mainEl.contains(a) && a.matches('input, textarea, select, [contenteditable]')) return true;
  return [...mainEl.querySelectorAll('textarea, input[type=text]')].some((el) => el.value !== el.defaultValue);
};
function refreshCurrent() {
  if (isEditing()) { pendingRefresh = true; return; }
  pendingRefresh = false;
  navigate(currentTab, { scroll: false });
}
mainEl.addEventListener('focusout', () => setTimeout(() => { if (pendingRefresh && !isEditing()) refreshCurrent(); }, 50));

window.addEventListener('nous-deux:sync', (e) => {
  if (e.detail?.what === 'status') {
    updateAuthBtn();
    const sheet = document.querySelector('.account-sheet');
    const typing = sheet?.contains(document.activeElement) && document.activeElement.matches('input, textarea');
    if (sheet && !typing) renderSheetBody(sheet);
  }
  refreshCurrent();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelector('.sheet-backdrop')?.remove();
});

// Une illustration qui ne charge pas est simplement masquée : le contenu reste utilisable.
document.addEventListener('error', (e) => {
  const el = e.target;
  if (el instanceof HTMLImageElement) el.classList.add('img-failed');
}, true);
// Images de la coquille (ex. brindille) qui ont échoué avant le chargement de ce script.
[...document.images].forEach((img) => {
  if (img.complete && img.naturalWidth === 0) img.classList.add('img-failed');
});

initAuth();
navigate(location.hash.slice(1) || 'accueil', { scroll: false });
window.addEventListener('hashchange', () => navigate(location.hash.slice(1)));
