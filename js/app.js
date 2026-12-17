import { renderAccueil } from './accueil.js';
import { renderUnivers } from './univers.js';
import { renderEnveloppes } from './enveloppes.js';
import { renderSouvenirs } from './souvenirs.js';
import { renderJardin } from './jardin.js';
import { initAuth } from './auth.js';

const mainEl = document.getElementById('main-content');
const navButtons = document.querySelectorAll('.nav-item');

const routes = {
  accueil: renderAccueil,
  univers: renderUnivers,
  enveloppes: renderEnveloppes,
  souvenirs: renderSouvenirs,
  jardin: renderJardin
};

export function navigate(tab) {
  const render = routes[tab] || renderAccueil;
  navButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  render(mainEl, { navigate });
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => navigate(btn.dataset.tab));
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

initAuth();
navigate('accueil');
