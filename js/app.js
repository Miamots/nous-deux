import { renderAccueil } from './accueil.js';
import { renderUnivers } from './univers.js';
import { renderEnveloppes } from './enveloppes.js';
import { renderSouvenirs } from './souvenirs.js';
import { renderJardin } from './jardin.js';
import { initAuth, getCurrentUser } from './auth.js';
import { esc, toast, clearToast } from './utils.js';

const mainEl = document.getElementById('main-content');
const navButtons = document.querySelectorAll('.nav-item');

const routes = {
  accueil: renderAccueil,
  univers: renderUnivers,
  enveloppes: renderEnveloppes,
  souvenirs: renderSouvenirs,
  jardin: renderJardin
};

export async function navigate(tab, { scroll = true } = {}) {
  if (!routes[tab]) tab = 'accueil';
  clearToast();
  navButtons.forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
  });
  if (location.hash !== `#${tab}`) history.replaceState(null, '', `#${tab}`);
  try {
    await routes[tab](mainEl, { navigate });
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
authBtn.textContent = (getCurrentUser().displayName || 'V').charAt(0);
authBtn.addEventListener('click', () => {
  const existing = document.querySelector('.sheet-backdrop');
  if (existing) { existing.remove(); return; }
  clearToast();
  const user = getCurrentUser();
  const mode = window.__NOUS_DEUX_MODE__ === 'firebase' ? 'Connecté à Firebase' : 'Mode démo (données gardées sur cet appareil)';
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Profil et réglages">
      <h2 class="card-title">${esc(user.displayName)}</h2>
      <p class="helper-note">${esc(mode)}</p>
      <p class="helper-note">Version : <strong>${esc(swVersion)}</strong></p>
      <div class="btn-row" style="margin-top:12px;">
        <button class="btn btn-primary" id="btn-check-update">Vérifier les mises à jour</button>
        <button class="btn" id="btn-close-sheet">Fermer</button>
      </div>
      <details style="margin-top:16px;">
        <summary class="helper-note" style="cursor:pointer;">Effacer mes données locales</summary>
        <p class="helper-note" style="margin:8px 0;">Supprime météo, notes, gratitudes, histoires et réponses gardées sur cet appareil.</p>
        <button class="btn" id="btn-reset-local">Tout effacer</button>
      </details>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  wrap.querySelector('#btn-close-sheet').addEventListener('click', close);
  wrap.querySelector('#btn-check-update').addEventListener('click', async () => {
    const reg = await swReady;
    try { await reg?.update(); } catch {}
    close();
    reloading = true;
    location.reload();
  });
  wrap.querySelector('#btn-reset-local').addEventListener('click', () => {
    if (!confirm('Effacer toutes les données de « Nous deux » sur cet appareil ?')) return;
    Object.keys(localStorage).filter((k) => k.startsWith('nous_deux_')).forEach((k) => localStorage.removeItem(k));
    close();
    location.reload();
  });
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
