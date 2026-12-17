// Petits outils partagés par tous les modules.

/** Échappe le texte avant de l'insérer dans du HTML (évite que « < » ou « & » cassent l'affichage). */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Lecture / écriture locale sans jamais planter (navigation privée, stockage plein…). */
export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {}
  return typeof fallback === 'function' ? fallback() : structuredClone(fallback);
}

/** La synchronisation (js/sync.js) s'abonne ici pour être prévenue de chaque enregistrement. */
let saveHook = null;
export function setSaveHook(fn) { saveHook = fn; }

export function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
  try { saveHook?.(key, value); } catch (err) { console.warn('sync', err); }
}

/** Charge un fichier de données une seule fois par session. */
const dataCache = new Map();
export function loadData(name) {
  if (!dataCache.has(name)) {
    const p = fetch(`./data/${name}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`data/${name}.json : ${res.status}`);
        return res.json();
      })
      .catch((err) => {
        dataCache.delete(name);
        throw err;
      });
    dataCache.set(name, p);
  }
  return dataCache.get(name);
}

/** Petit message éphémère en bas de l'écran. */
export function toast(message, { action, onAction, duration = 3200 } = {}) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toast._t);
  const el = document.createElement('div');
  el.className = duration ? 'toast' : 'toast toast-sticky';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button" class="toast-btn">${esc(action)}</button>` : ''}`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('visible'));
  if (action) el.querySelector('.toast-btn').addEventListener('click', () => { onAction?.(); el.remove(); });
  if (duration) toast._t = setTimeout(() => { el.classList.remove('visible'); setTimeout(() => el.remove(), 300); }, duration);
  return el;
}

export const todayFr = () => new Date().toLocaleDateString('fr-CA');

export function clearToast() {
  document.querySelector('.toast:not(.toast-sticky)')?.remove();
}
