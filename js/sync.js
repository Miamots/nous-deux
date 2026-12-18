/*
 * Synchronisation Firebase de « Nous deux »
 *
 * Deux espaces bien séparés :
 *  1. users/{uid}/state/{clé}     → TES données (privées et partagées), visibles par toi seul·e,
 *                                   pour les retrouver sur tous tes appareils.
 *  2. couples/{code}/feed/{id}    → UNIQUEMENT ce que tu as choisi de partager
 *                                   (météo partagée, partages, moments, mots doux).
 *                                   Ton partenaire le lit; il peut y ajouter un cœur ou une réponse.
 *
 * L'appli continue de lire et d'écrire dans localStorage comme avant : ce module
 * recopie dans Firestore ce qui change, et ramène sur l'appareil ce qui arrive d'ailleurs.
 * Sans configuration Firebase, rien ne change (mode démo).
 */
import { firebaseConfig, isFirebaseConfigured, VAPID_KEY, isPushConfigured } from './firebase.js';
import { setSaveHook } from './utils.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';
const P = 'nous_deux_';

/* Données personnelles recopiées sur tes autres appareils (jamais vues par le partenaire). */
const PRIVATE_KEYS = [
  'meteo', 'daily_notes', 'stories', 'gratitudes', 'enveloppes_reponses',
  'envies', 'quiz', 'essential_needs', 'vus', 'contexte', 'univers',
  // v19 : Mon jardin intérieur (journal privé), tentatives de quiz et découvertes confirmées.
  // Elles vont seulement dans users/{uid}/state (règle : propriétaire seulement). Jamais dans le fil commun,
  // ni dans un compteur, une nouveauté ou une notification. Seule une découverte marquée « shared » est publiée.
  'journal', 'journal_brouillon', 'quiz_tentatives', 'decouvertes'
];
/* Clés dont certains éléments peuvent être partagés avec le partenaire. */
const SHARED_SOURCES = ['meteo', 'daily_notes', 'stories', 'gratitudes'];

const META_KEY = `${P}_sync`;        // { uid, keys: { meteo: horodatage, … } }
const FEED_CACHE_KEY = `${P}_feed`;  // dernière copie du fil commun, pour l'affichage hors ligne
const ME_KEY = `${P}_moi`;           // { name } pour saluer avant la fin de la connexion
const PUSH_KEY = `${P}_push`;        // jeton de notification de cet appareil

/* ---------- État ---------- */
const state = {
  status: isFirebaseConfigured() ? 'loading' : 'off', // off | loading | unavailable | signed-out | ready
  user: null,        // { uid, name, email }
  coupleId: null,
  couple: null,      // { members, names }
  feed: new Map(),   // id → document du fil commun
  feedLoaded: false,
  envelopes: new Map(), // id d'enveloppe → échange à deux (sans les réponses)
  invites: new Map(),   // invitations « moment à deux »
  quizzes: new Map(),   // v19 : quiz à deux (sans les réponses)
  quizAsync: 'unknown', // v19 : 'on' si les règles serveur des quiz à deux sont déployées, 'off' sinon
  push: 'off',       // off | on | denied | unsupported | busy
  error: null
};

let A, F, app, auth, db; // modules et instances Firebase
let unsubs = [];
let coupleUnsubs = [];
let firstStateSnapshot = true;

/* ---------- Petits outils ---------- */
const readRaw = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const readLocal = (key) => { try { const r = readRaw(key); return r ? JSON.parse(r) : null; } catch { return null; } };
const writeRaw = (key, raw) => { try { localStorage.setItem(key, raw); } catch {} };
const loadMeta = () => { const m = readLocal(META_KEY) || {}; m.keys ||= {}; return m; };
const saveMeta = (m) => writeRaw(META_KEY, JSON.stringify(m));
const firstName = (s) => String(s || '').trim().split(/\s+/)[0] || 'Moi';

/** Horodatage tiré d'un identifiant comme « note-1734450000000 ». */
export const idTs = (id) => { const m = String(id || '').match(/(\d{10,})/); return m ? Number(m[1]) : 0; };

function emit(what) {
  window.dispatchEvent(new CustomEvent('nous-deux:sync', { detail: { what } }));
}

/* Cache local du fil commun, pour afficher les partages du partenaire même hors ligne. */
(function restoreFeedCache() {
  if (state.status === 'off') return;
  const cached = readLocal(FEED_CACHE_KEY);
  if (cached?.uid && Array.isArray(cached.items)) {
    cached.items.forEach((d) => state.feed.set(d.id, d));
    state.cachedUid = cached.uid;
    state.cachedPartner = cached.partner || null;
  }
})();

/* ---------- Démarrage ---------- */
export async function initSync() {
  if (!isFirebaseConfigured()) { state.status = 'off'; return; }
  try {
    const [appM, authM, fsM] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-auth.js`),
      import(`${SDK}/firebase-firestore.js`)
    ]);
    A = authM; F = fsM;
    app = appM.initializeApp(firebaseConfig);
    auth = A.getAuth(app);
    auth.languageCode = 'fr';
    db = F.getFirestore(app);
  } catch (err) {
    console.warn('Firebase indisponible', err);
    state.status = 'unavailable';
    emit('status');
    return;
  }
  setSaveHook(onLocalSave);
  A.onAuthStateChanged(auth, handleUser);
}

function stopListeners() {
  unsubs.forEach((u) => u()); unsubs = [];
  stopCoupleListeners();
}
function stopCoupleListeners() {
  coupleUnsubs.forEach((u) => u()); coupleUnsubs = [];
  state.couple = null; state.feedLoaded = false;
  state.envelopes = new Map(); state.invites = new Map();
  state.quizzes = new Map(); state.quizAsync = 'unknown';
}

async function handleUser(user) {
  stopListeners();
  state.profileLoaded = false;
  if (!user) {
    state.user = null; state.coupleId = null; state.status = 'signed-out';
    emit('status');
    return;
  }
  const name = firstName(user.displayName || user.email);
  state.user = { uid: user.uid, name, email: user.email || '' };
  writeRaw(ME_KEY, JSON.stringify({ name }));

  // Un autre compte que la dernière fois sur cet appareil : on repart d'une fusion, pas d'un écrasement.
  const meta = loadMeta();
  if (meta.uid !== user.uid) { saveMeta({ uid: user.uid, keys: {} }); }
  if (state.cachedUid && state.cachedUid !== user.uid) { state.feed.clear(); state.cachedPartner = null; }

  state.status = 'ready';
  emit('status');

  const userRef = F.doc(db, 'users', user.uid);
  F.setDoc(userRef, { name, lastSeen: F.serverTimestamp() }, { merge: true }).catch(report);

  // 1. Mes données personnelles
  firstStateSnapshot = true;
  unsubs.push(F.onSnapshot(F.collection(db, 'users', user.uid, 'state'), applyRemoteState, report));

  // 2. Mon couple
  unsubs.push(F.onSnapshot(userRef, (snap) => {
    const coupleId = snap.data()?.coupleId || null;
    state.profileLoaded = true;
    if (coupleId === state.coupleId && coupleUnsubs.length) return;
    stopCoupleListeners();
    state.coupleId = coupleId;
    if (coupleId) listenCouple(coupleId);
    emit('status');
  }, report));

  // 3. Notifications déjà autorisées sur cet appareil : on rafraîchit le jeton sans rien demander.
  if (isPushConfigured() && 'Notification' in window && Notification.permission === 'granted') {
    registerPush({ silent: true }).catch(() => {});
  } else if ('Notification' in window && Notification.permission === 'denied') {
    state.push = 'denied';
  }
}

function report(err) {
  console.warn('Synchronisation :', err);
  state.error = err?.code || err?.message || String(err);
  emit('status');
}

/* ---------- 1. Données personnelles ---------- */
function mergeValues(local, remote) {
  if (Array.isArray(local) && Array.isArray(remote)) {
    const ids = new Set(remote.map((x) => x?.id).filter(Boolean));
    const extra = local.filter((x) => x?.id && !ids.has(x.id));
    if (!extra.length) return remote;
    return [...remote, ...extra].sort((a, b) => idTs(b?.id) - idTs(a?.id));
  }
  if (local && remote && typeof local === 'object' && typeof remote === 'object' && !Array.isArray(local)) {
    return { ...local, ...remote };
  }
  return remote;
}

function applyRemoteState(snap) {
  const meta = loadMeta();
  const seen = new Set();
  let changed = false;
  const toPush = [];

  snap.docs.forEach((d) => {
    if (!PRIVATE_KEYS.includes(d.id)) return;
    seen.add(d.id);
    if (d.metadata.hasPendingWrites) return; // c'est ma propre écriture qui revient
    const { value, updatedAt = 0 } = d.data();
    const key = P + d.id;
    const localTs = meta.keys[d.id] || 0;
    if (updatedAt <= localTs || typeof value !== 'string') {
      if (firstStateSnapshot && localTs > updatedAt) toPush.push(d.id);
      return;
    }
    const localRaw = readRaw(key);
    let next = value;
    if (!localTs && localRaw && localRaw !== value) {
      // Jamais synchronisé sur cet appareil : on fusionne au lieu d'écraser.
      try {
        const merged = JSON.stringify(mergeValues(JSON.parse(localRaw), JSON.parse(value)));
        if (merged !== value) { next = merged; toPush.push(d.id); }
      } catch {}
    }
    if (next !== localRaw) { writeRaw(key, next); changed = true; }
    meta.keys[d.id] = updatedAt;
  });

  if (firstStateSnapshot) {
    // Ce qui existe ici mais pas encore en ligne part vers Firestore.
    PRIVATE_KEYS.forEach((k) => { if (!seen.has(k) && readRaw(P + k) != null) toPush.push(k); });
    firstStateSnapshot = false;
  }
  saveMeta(meta);
  [...new Set(toPush)].forEach(pushKey);
  if (changed) { emit('data'); schedulePublish(); }
}

function pushKey(shortKey) {
  if (!state.user) return;
  const raw = readRaw(P + shortKey);
  if (raw == null) return;
  const ts = Date.now();
  const meta = loadMeta();
  meta.keys[shortKey] = ts;
  saveMeta(meta);
  F.setDoc(F.doc(db, 'users', state.user.uid, 'state', shortKey), { value: raw, updatedAt: ts }).catch(report);
}

function onLocalSave(key) {
  if (!key.startsWith(P) || !state.user) return;
  const shortKey = key.slice(P.length);
  if (PRIVATE_KEYS.includes(shortKey)) pushKey(shortKey);
  if (SHARED_SOURCES.includes(shortKey) || ['essential_needs', 'univers', 'quiz', 'decouvertes', 'envies'].includes(shortKey)) schedulePublish();
}

/* ---------- 2. Couple et fil commun ---------- */
function listenCouple(coupleId) {
  coupleUnsubs.push(F.onSnapshot(F.doc(db, 'couples', coupleId), (snap) => {
    const c = snap.data();
    state.couple = c && c.members?.includes(state.user?.uid) ? c : null;
    emit('status');
    if (state.couple && !state.feedLoaded && coupleUnsubs.length === 1) listenFeed(coupleId);
  }, report));
}

function listenFeed(coupleId) {
  coupleUnsubs.push(F.onSnapshot(F.collection(db, 'couples', coupleId, 'feed'), (snap) => {
    state.feed = new Map(snap.docs.map((d) => [d.id, { ...d.data(), id: d.id }]));
    const first = !state.feedLoaded;
    state.feedLoaded = true;
    const partner = getPartner();
    writeRaw(FEED_CACHE_KEY, JSON.stringify({ uid: state.user?.uid, partner, items: [...state.feed.values()] }));
    if (first) schedulePublish();
    if (!snap.metadata.hasPendingWrites) emit('data');
  }, report));
  coupleUnsubs.push(F.onSnapshot(F.collection(db, 'couples', coupleId, 'envelopes'), (snap) => {
    state.envelopes = new Map(snap.docs.map((d) => [d.id, { ...d.data(), id: d.id }]));
    // Les deux ont répondu et sont prêts, mais personne n'a encore ouvert : on ouvre (cas de clics simultanés).
    const p = getPartner();
    state.envelopes.forEach((e) => {
      const both = (m) => p && m?.[state.user.uid] && m?.[p.uid];
      if (!e.revealed && both(e.answered) && both(e.ready)) {
        F.updateDoc(envRef(e.id), { revealed: true, revealedAt: Date.now() }).catch(() => {});
      }
    });
    if (!snap.metadata.hasPendingWrites) emit('data');
  }, report));
  // v19 — Quiz à deux. Si les règles de couples/{code}/quizzes ne sont pas encore déployées, la lecture est refusée :
  // on note simplement que la réponse « chacun de notre côté » n'est pas disponible (aucun faux bouton).
  coupleUnsubs.push(F.onSnapshot(F.collection(db, 'couples', coupleId, 'quizzes'), (snap) => {
    state.quizzes = new Map(snap.docs.map((d) => [d.id, { ...d.data(), id: d.id }]));
    const was = state.quizAsync;
    state.quizAsync = 'on';
    const p = getPartner();
    state.quizzes.forEach((q) => {
      const both = (m) => p && m?.[state.user.uid] && m?.[p.uid];
      if (!q.revealed && both(q.answered) && both(q.ready)) {
        F.updateDoc(quizRef(q.id), { revealed: true, revealedAt: Date.now() }).catch(() => {});
      }
    });
    if (!snap.metadata.hasPendingWrites || was !== 'on') emit('data');
  }, (err) => {
    console.info('Quiz à deux indisponibles (règles non déployées ?)', err?.code || err);
    state.quizAsync = 'off';
    emit('data');
  }));
  coupleUnsubs.push(F.onSnapshot(F.collection(db, 'couples', coupleId, 'invites'), (snap) => {
    state.invites = new Map(snap.docs.map((d) => [d.id, { ...d.data(), id: d.id }]));
    if (!snap.metadata.hasPendingWrites) emit('data');
  }, report));
}

/** Ce que je partage actuellement, d'après mes données locales. */
function desiredFeed() {
  const uid = state.user.uid;
  const out = new Map();
  const m = readLocal(P + 'meteo');
  if (m?.shared && ((m.weathers?.length) || (m.needs?.length) || m.note)) {
    out.set(`meteo_${uid}`, {
      kind: 'meteo',
      weathers: (m.weathers || []).slice(0, 2),
      needs: m.needs || [],
      note: m.note || '',
      updatedAt: m.updatedAt || Date.now()
    });
  }
  const add = (kind, list) => (Array.isArray(list) ? list : []).forEach((it) => {
    if (!it?.shared || !it.id || it.id === 'grat-demo-1') return;
    if (!it.text && !it.photoUrl && !it.audioUrl) return;
    out.set(`${uid}_${it.id}`, {
      kind, localId: it.id, text: String(it.text || '').slice(0, 4000),
      tag: it.tag || '', date: it.date || '', ts: idTs(it.id) || Date.now(),
      photoUrl: it.photoUrl || '', audioUrl: it.audioUrl || '', audioDur: it.audioDur || 0
    });
  });
  add('note', readLocal(P + 'daily_notes'));
  add('story', readLocal(P + 'stories'));
  add('gratitude', readLocal(P + 'gratitudes'));

  // Nos univers : seulement ce que la personne a choisi de partager, élément par élément.
  const needs = readLocal(P + 'essential_needs');
  (Array.isArray(needs) ? needs : []).forEach((n) => {
    if (!n?.shared || !n.id || !n.title) return;
    const lines = (a) => (Array.isArray(a) ? a : []).map((x) => String(x).slice(0, 300)).slice(0, 8);
    out.set(`${uid}_need_${n.id}`, {
      kind: 'need', localId: n.id, title: String(n.title).slice(0, 120), text: String(n.description || '').slice(0, 1000),
      understanding: String(n.understanding || '').slice(0, 1000), couple: lines(n.couple), self: lines(n.self),
      dimension: n.dimension || '', ts: n.sharedAt || Date.now()
    });
  });
  const u = readLocal(P + 'univers') || {};
  (Array.isArray(u.cards) ? u.cards : []).forEach((id) => {
    if (!u.sharedCards?.[id]) return;
    out.set(`${uid}_pref_${id}`, { kind: 'pref', cardId: id, family: String(id).slice(0, 3), ts: u.sharedAt?.[id] || Date.now() });
  });
  if (u.quizShared) {
    const q = readLocal(P + 'quiz');
    if (q?.done && q.answers) {
      const counts = {};
      Object.values(q.answers).forEach((f) => { counts[f] = (counts[f] || 0) + 1; });
      const max = Math.max(0, ...Object.values(counts));
      const top = Object.keys(counts).filter((f) => counts[f] === max && max > 0).sort();
      if (top.length) out.set(`${uid}_quiz`, { kind: 'quiz', top, ts: u.quizSharedAt || Date.now() });
    }
  }

  // v19 — Découvertes confirmées dans un quiz « Je me découvre » : seulement celles que la personne a choisi de partager,
  // dans ses propres mots. Ni les réponses, ni les notes, ni la synthèse automatique.
  const decs = readLocal(P + 'decouvertes');
  (Array.isArray(decs) ? decs : []).forEach((d) => {
    if (!d?.shared || !d.id || !(d.text || d.pistes?.length)) return;
    out.set(`${uid}_dec_${d.id}`, {
      kind: 'decouverte', localId: d.id, quizId: String(d.quizId || ''), title: String(d.quizTitle || '').slice(0, 120),
      text: String(d.text || '').slice(0, 1000), pistes: (Array.isArray(d.pistes) ? d.pistes : []).map((x) => String(x).slice(0, 200)).slice(0, 4),
      ts: d.sharedAt || Date.now()
    });
  });

  // v19 — Mes envies pour plus tard : une envie n'est publiée que si la personne l'a explicitement proposée à l'autre.
  const envies = readLocal(P + 'envies');
  (Array.isArray(envies) ? envies : []).forEach((e) => {
    if (!e?.shared || !e.id || !(e.title || e.text)) return;
    out.set(`${uid}_envie_${e.id}`, {
      kind: 'envie', localId: e.id, refId: e.custom ? '' : String(e.id), category: String(e.category || ''),
      title: String(e.title || '').slice(0, 120), text: String(e.text || '').slice(0, 1000), note: String(e.note || '').slice(0, 500),
      ts: e.sharedAt || Date.now()
    });
  });
  return out;
}

const CONTENT_FIELDS = ['kind', 'text', 'tag', 'date', 'weathers', 'needs', 'note', 'photoUrl', 'audioUrl', 'title', 'understanding', 'couple', 'self', 'cardId', 'top', 'dimension', 'quizId', 'pistes', 'refId', 'category'];
const sameContent = (a, b) => CONTENT_FIELDS.every((f) => JSON.stringify(a?.[f] ?? null) === JSON.stringify(b?.[f] ?? null));

let publishTimer = null;
function schedulePublish() {
  clearTimeout(publishTimer);
  publishTimer = setTimeout(publishShared, 400);
}

function publishShared() {
  if (!state.user || !state.couple || !state.feedLoaded) return;
  const uid = state.user.uid;
  const want = desiredFeed();
  const col = ['couples', state.coupleId, 'feed'];
  want.forEach((data, id) => {
    const cur = state.feed.get(id);
    if (cur && sameContent(cur, data)) return;
    F.setDoc(F.doc(db, ...col, id), { ...data, author: uid, authorName: state.user.name }, { merge: true }).catch(report);
  });
  state.feed.forEach((d, id) => {
    if (d.author === uid && !want.has(id)) F.deleteDoc(F.doc(db, ...col, id)).catch(report);
  });
}

/* ---------- Ce que l'interface peut lire ---------- */
export const syncStatus = () => ({ ...state, feed: undefined, partner: getPartner() });

/** Utilisateur affiché (nom) : compte connecté, sinon dernier nom connu, sinon null. */
export function syncUser() {
  if (state.user) return { uid: state.user.uid, displayName: state.user.name };
  if (state.status !== 'off') {
    const me = readLocal(ME_KEY);
    if (me?.name) return { uid: 'local', displayName: me.name };
  }
  return null;
}

export function getPartner() {
  const c = state.couple;
  const uid = state.user?.uid;
  if (c && uid) {
    const other = (c.members || []).find((m) => m !== uid);
    return other ? { uid: other, name: c.names?.[other] || 'Ton partenaire' } : null;
  }
  // Pendant la connexion, on garde le dernier partenaire connu pour éviter un clignotement.
  if (!uid || (!state.feedLoaded && state.cachedUid === uid && (!state.profileLoaded || state.coupleId))) return state.cachedPartner || null;
  return null;
}

/** Partages de mon partenaire d'un type donné (note | story | gratitude), du plus récent au plus ancien. */
export function partnerItems(kind) {
  const p = getPartner();
  if (!p) return [];
  return [...state.feed.values()]
    .filter((d) => d.author === p.uid && d.kind === kind)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

export function partnerMeteo() {
  const p = getPartner();
  return p ? state.feed.get(`meteo_${p.uid}`) || null : null;
}

/** Le document partagé correspondant à l'un de MES éléments (pour afficher le cœur ou la réponse reçus). */
export function myShared(localId) {
  const uid = state.user?.uid || state.cachedUid;
  return uid ? state.feed.get(`${uid}_${localId}`) || null : null;
}

/** Cœur ou réponse sur un partage de mon partenaire. */
export async function reactToPartner(feedId, { heart, reply } = {}) {
  if (!state.user || !state.coupleId) return;
  const patch = {};
  if (heart !== undefined) patch.partnerHeart = !!heart;
  if (reply !== undefined) { patch.partnerReply = String(reply).slice(0, 1000); patch.partnerReplyAt = Date.now(); }
  const cur = state.feed.get(feedId);
  if (cur) state.feed.set(feedId, { ...cur, ...patch });
  emit('data');
  await F.updateDoc(F.doc(db, 'couples', state.coupleId, 'feed', feedId), patch).catch(report);
}

/* ---------- Compte ---------- */
export async function signIn() {
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await A.signInWithPopup(auth, provider);
  } catch (err) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(err.code)) {
      await A.signInWithRedirect(auth, provider);
    } else if (err.code !== 'auth/popup-closed-by-user') {
      throw err;
    }
  }
}

export async function signOutUser() {
  await unregisterPush().catch(() => {});
  await A.signOut(auth);
}

/* ---------- Relier les deux comptes ---------- */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans 0/O, 1/I/L
const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function createInvite() {
  const uid = state.user.uid;
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const code = [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
  await F.setDoc(F.doc(db, 'couples', code), {
    members: [uid],
    names: { [uid]: state.user.name },
    createdAt: F.serverTimestamp()
  });
  await F.setDoc(F.doc(db, 'users', uid), { coupleId: code }, { merge: true });
  return code;
}

export async function joinCouple(input) {
  const uid = state.user.uid;
  const code = normalizeCode(input);
  if (code.length !== 8) throw new Error('Le code compte 8 caractères.');
  const ref = F.doc(db, 'couples', code);
  const snap = await F.getDoc(ref);
  if (!snap.exists()) throw new Error('Ce code est introuvable. Vérifie-le avec ton partenaire.');
  const c = snap.data();
  if (!c.members.includes(uid)) {
    if (c.members.length >= 2) throw new Error('Ce code a déjà servi à relier deux personnes.');
    await F.updateDoc(ref, { members: [...c.members, uid], [`names.${uid}`]: state.user.name });
  }
  await F.setDoc(F.doc(db, 'users', uid), { coupleId: code }, { merge: true });
}

/* ---------- Notifications ---------- */
export function pushSupport() {
  if (!isPushConfigured()) return 'not-configured';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
    return ios && !standalone ? 'ios-install' : 'unsupported';
  }
  return 'ok';
}

async function getMessagingToken() {
  const M = await import(`${SDK}/firebase-messaging.js`);
  if (!(await M.isSupported())) throw new Error('unsupported');
  const reg = await navigator.serviceWorker.ready;
  const messaging = M.getMessaging(app);
  return { M, messaging, token: await M.getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg }) };
}

/** Active les notifications sur CET appareil (à appeler depuis un clic). */
export async function registerPush({ silent = false } = {}) {
  if (!state.user || pushSupport() !== 'ok') return state.push;
  if (!silent) {
    state.push = 'busy'; emit('status');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { state.push = perm === 'denied' ? 'denied' : 'off'; emit('status'); return state.push; }
  }
  try {
    const { token } = await getMessagingToken();
    if (!token) throw new Error('no-token');
    const old = readRaw(PUSH_KEY);
    if (old && old !== token) F.deleteDoc(F.doc(db, 'users', state.user.uid, 'tokens', old)).catch(() => {});
    await F.setDoc(F.doc(db, 'users', state.user.uid, 'tokens', token), {
      updatedAt: F.serverTimestamp(),
      device: navigator.userAgent.slice(0, 180)
    });
    writeRaw(PUSH_KEY, token);
    state.push = 'on';
  } catch (err) {
    console.warn('Notifications', err);
    state.push = 'off';
    if (!silent) state.error = 'push:' + (err.code || err.message);
  }
  emit('status');
  return state.push;
}

export async function unregisterPush() {
  const token = readRaw(PUSH_KEY);
  try { localStorage.removeItem(PUSH_KEY); } catch {}
  if (state.user && token) await F.deleteDoc(F.doc(db, 'users', state.user.uid, 'tokens', token)).catch(() => {});
  try {
    const M = await import(`${SDK}/firebase-messaging.js`);
    await M.deleteToken(M.getMessaging(app));
  } catch {}
  state.push = 'off';
  emit('status');
}

/* ---------- Lien actif ---------- */
export const isLinked = () => !!(state.user && state.couple && getPartner());
export const myUid = () => state.user?.uid || null;

/* ---------- Photos et vocaux (Firebase Storage) ---------- */
let S = null;
async function storage() {
  if (!S) {
    const mod = await import(`${SDK}/firebase-storage.js`);
    S = { mod, st: mod.getStorage(app) };
  }
  return S;
}

/** Photo ou vocal possible dès qu'on est connecté·e (avant d'être relié·e : gardé pour soi). */
export const canUploadMedia = () => !!state.user;

/**
 * Envoie une photo ou un vocal; renvoie { url, path }.
 * Relié·e : couples/{code}/media/{auteur}/… (lisible par vous deux).
 * Pas encore relié·e : users/{uid}/media/… (lisible par soi seulement).
 */
export async function uploadMedia(blob, { kind, itemId }) {
  if (!state.user) throw new Error('Connecte-toi pour ajouter une photo ou un vocal.');
  const { mod, st } = await storage();
  const type = blob.type || (kind === 'photo' ? 'image/jpeg' : 'audio/webm');
  const ext = kind === 'photo' ? 'jpg' : (type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm');
  const file = `${itemId}-${kind}.${ext}`;
  const path = isLinked()
    ? `couples/${state.coupleId}/media/${state.user.uid}/${file}`
    : `users/${state.user.uid}/media/${file}`;
  const ref = mod.ref(st, path);
  await mod.uploadBytes(ref, blob, { contentType: type });
  return { url: await mod.getDownloadURL(ref), path };
}

/* ---------- Enveloppes à deux ----------
 * couples/{code}/envelopes/{id}            : { envId, text, ambiance, from, answered:{uid}, ready:{uid}, revealed }
 * couples/{code}/envelopes/{id}/answers/{uid} : { text } — lisible par son auteur seulement, jusqu'au dévoilement.
 */
export const envelopeExchanges = () => [...state.envelopes.values()];
export const envelopeExchange = (envId) => state.envelopes.get(envId) || null;

const envRef = (envId) => F.doc(db, 'couples', state.coupleId, 'envelopes', envId);
const answerRef = (envId, uid) => F.doc(db, 'couples', state.coupleId, 'envelopes', envId, 'answers', uid);

/** Ma réponse (lecture seule de la mienne). */
export async function myEnvelopeAnswer(envId) {
  if (!isLinked() || !state.envelopes.has(envId)) return null;
  try { const s = await F.getDoc(answerRef(envId, state.user.uid)); return s.exists() ? s.data().text : null; } catch { return null; }
}

/** Les deux réponses, une fois l'enveloppe dévoilée. */
export async function revealedAnswers(envId) {
  const ex = state.envelopes.get(envId);
  if (!ex?.revealed) return null;
  const p = getPartner();
  const [mine, theirs] = await Promise.all([state.user.uid, p.uid].map((u) => F.getDoc(answerRef(envId, u)).then((s) => s.data()?.text || '').catch(() => '')));
  return { mine, theirs };
}

/** Répondre à une enveloppe (et l'envoyer à l'autre si elle ne l'est pas déjà). */
export async function answerEnvelope(env, text, { ready }) {
  if (!isLinked()) throw new Error('Reliez vos comptes pour échanger des enveloppes.');
  const uid = state.user.uid;
  const existing = state.envelopes.get(env.id);
  if (!existing) {
    await F.setDoc(envRef(env.id), {
      envId: env.id, text: env.text, ambiance: env.ambiance || '', inspirationId: env.inspirationId || '',
      from: uid, fromName: state.user.name,
      createdAt: Date.now(), answered: {}, ready: {}, revealed: false
    });
  } else if (existing.revealed) {
    throw new Error('Cette enveloppe est déjà dévoilée.');
  }
  await F.setDoc(answerRef(env.id, uid), { text: String(text).slice(0, 4000), updatedAt: Date.now() });
  await setEnvelopeState(env.id, { answered: true, ready: !!ready });
}

/** Je suis prêt·e à dévoiler. Si l'autre l'est aussi et que les deux ont répondu, l'enveloppe s'ouvre. */
export async function setEnvelopeReady(envId) {
  await setEnvelopeState(envId, { ready: true });
}

async function setEnvelopeState(envId, { answered, ready }) {
  const uid = state.user.uid;
  const cur = state.envelopes.get(envId) || { answered: {}, ready: {} };
  const p = getPartner();
  const patch = {};
  if (answered) patch[`answered.${uid}`] = true;
  if (ready) patch[`ready.${uid}`] = true;
  const nowAnswered = { ...(cur.answered || {}), ...(answered ? { [uid]: true } : {}) };
  const nowReady = { ...(cur.ready || {}), ...(ready ? { [uid]: true } : {}) };
  if (p && nowAnswered[uid] && nowAnswered[p.uid] && nowReady[uid] && nowReady[p.uid]) {
    patch.revealed = true;
    patch.revealedAt = Date.now();
  }
  await F.updateDoc(envRef(envId), patch);
}

/* ---------- Invitations « moment à deux » ---------- */
export const invitesList = () => [...state.invites.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

export async function sendInvite({ inspirationId = '', title, text = '', detail = '', when = '', note = '' }) {
  if (!isLinked()) throw new Error('Reliez vos comptes pour inviter.');
  const p = getPartner();
  const id = `inv-${Date.now()}`;
  await F.setDoc(F.doc(db, 'couples', state.coupleId, 'invites', id), {
    from: state.user.uid, fromName: state.user.name, to: p.uid,
    inspirationId, title: String(title).slice(0, 120), text: String(text).slice(0, 500), detail: String(detail).slice(0, 1000),
    when: String(when).slice(0, 60), note: String(note).slice(0, 500),
    status: 'pending', createdAt: Date.now()
  });
}

export async function answerInvite(id, status) {
  await F.updateDoc(F.doc(db, 'couples', state.coupleId, 'invites', id), { status, answeredAt: Date.now() });
}

/* ---------- v19 — Quiz à deux (« Je te découvre », « Nous nous découvrons ») ----------
 * Même protocole que les enveloppes, dans une collection à part pour ne jamais les mélanger :
 * couples/{code}/quizzes/{id}              : { quizId, mode, about, title, from, answered:{uid}, ready:{uid}, revealed }
 * couples/{code}/quizzes/{id}/answers/{uid} : { text } — JSON des choix; lisible par son auteur seulement jusqu'au dévoilement.
 * Le dévoilement est vérifié par les règles Firestore (deux réponses + deux accords), jamais par le seul client.
 * Les nuances écrites restent sur l'appareil : elles ne sont pas envoyées.
 */
const quizRef = (id) => F.doc(db, 'couples', state.coupleId, 'quizzes', id);
const quizAnswerRef = (id, uid) => F.doc(db, 'couples', state.coupleId, 'quizzes', id, 'answers', uid);

export const quizAsyncAvailable = () => isLinked() && state.quizAsync === 'on';
export const quizExchanges = () => [...state.quizzes.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
export const quizExchange = (id) => state.quizzes.get(id) || null;

/** Proposer un quiz à deux. mode 'toi' : about = la personne découverte. Rien n'est envoyé avant ce geste. */
export async function startQuizExchange({ quizId, mode, title, about }) {
  if (!quizAsyncAvailable()) throw new Error('unavailable');
  const id = `qz-${quizId}-${Date.now()}`;
  const data = {
    quizId, mode, title: String(title || '').slice(0, 120), from: state.user.uid, fromName: state.user.name,
    createdAt: Date.now(), answered: {}, ready: {}, revealed: false
  };
  if (mode === 'toi') data.about = about;
  await F.setDoc(quizRef(id), data);
  return id;
}

/** Mes réponses (lecture de la mienne seulement, avant le dévoilement). */
export async function myQuizAnswer(id) {
  if (!isLinked() || !state.quizzes.has(id)) return null;
  try { const s = await F.getDoc(quizAnswerRef(id, state.user.uid)); return s.exists() ? JSON.parse(s.data().text || 'null') : null; } catch { return null; }
}

export async function saveQuizAnswer(id, payload, { ready }) {
  const ex = state.quizzes.get(id);
  if (!ex) throw new Error('missing');
  if (ex.revealed) throw new Error('Ce quiz est déjà dévoilé.');
  const text = JSON.stringify(payload);
  if (text.length > 4000) throw new Error('too-long');
  await F.setDoc(quizAnswerRef(id, state.user.uid), { text, updatedAt: Date.now() });
  await setQuizState(id, { answered: true, ready: !!ready });
}

export async function setQuizReady(id, ready = true) {
  await setQuizState(id, { ready });
}

/** Retirer ma réponse avant le dévoilement : elle est vidée et mon accord est retiré. */
export async function withdrawQuizAnswer(id) {
  const ex = state.quizzes.get(id);
  if (!ex || ex.revealed) return;
  await F.setDoc(quizAnswerRef(id, state.user.uid), { text: JSON.stringify({ v: 1, withdrawn: true, a: {} }), updatedAt: Date.now() });
  await F.updateDoc(quizRef(id), { [`answered.${state.user.uid}`]: false, [`ready.${state.user.uid}`]: false });
}

/** Annuler une proposition pas encore dévoilée. */
export async function cancelQuizExchange(id) {
  const ex = state.quizzes.get(id);
  if (!ex || ex.revealed) return;
  await F.deleteDoc(quizAnswerRef(id, state.user.uid)).catch(() => {});
  await F.deleteDoc(quizRef(id));
}

async function setQuizState(id, { answered, ready }) {
  const uid = state.user.uid;
  const cur = state.quizzes.get(id) || { answered: {}, ready: {} };
  const p = getPartner();
  const patch = {};
  if (answered !== undefined) patch[`answered.${uid}`] = !!answered;
  if (ready !== undefined) patch[`ready.${uid}`] = !!ready;
  const nowA = { ...(cur.answered || {}), ...(answered !== undefined ? { [uid]: !!answered } : {}) };
  const nowR = { ...(cur.ready || {}), ...(ready !== undefined ? { [uid]: !!ready } : {}) };
  if (p && nowA[uid] && nowA[p.uid] && nowR[uid] && nowR[p.uid]) { patch.revealed = true; patch.revealedAt = Date.now(); }
  await F.updateDoc(quizRef(id), patch);
}

/** Les deux réponses, une fois le dévoilement autorisé par le serveur. */
export async function revealedQuizAnswers(id) {
  const ex = state.quizzes.get(id);
  if (!ex?.revealed) return null;
  const p = getPartner();
  const read = (u) => F.getDoc(quizAnswerRef(id, u)).then((s) => JSON.parse(s.data()?.text || 'null')).catch(() => null);
  const [mine, theirs] = await Promise.all([read(state.user.uid), read(p.uid)]);
  return { mine, theirs };
}
