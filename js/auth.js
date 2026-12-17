import { isFirebaseConfigured } from './firebase.js';
import { initSync, syncUser } from './sync.js';

export function initAuth() {
  window.__NOUS_DEUX_MODE__ = isFirebaseConfigured() ? 'firebase' : 'demo-local';
  return initSync();
}

/** Compte connecté (prénom Google) si Firebase est branché; sinon le profil de démonstration. */
export function getCurrentUser() {
  return syncUser() || { uid: 'demo-valerie', displayName: 'Valérie' };
}
