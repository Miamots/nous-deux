import { isFirebaseConfigured } from './firebase.js';

export function initAuth() {
  const mode = isFirebaseConfigured() ? 'firebase' : 'demo-local';
  window.__NOUS_DEUX_MODE__ = mode;
}

export function getCurrentUser() {
  return {
    uid: 'demo-valerie',
    displayName: 'Valérie'
  };
}
