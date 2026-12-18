// « Une inspiration pour aujourd'hui » — moteur déterministe et local.
// Sources : data/inspirations.json (10 familles) + data/gestes.json (petits gestes existants, réutilisés tels quels).
// La météo intérieure n'influence pas le choix. Seuls les besoins cochés par la personne orientent doucement.
// Rien ici n'est un score, une tâche ou une mesure de la relation.
import { loadData, loadJSON, saveJSON, todayFr } from './utils.js';
import { isLinked, envelopeExchange, myUid, partnerItems, partnerMeteo } from './sync.js';

const DAY_KEY = 'nous_deux_inspiration_jour';     // { date, id, hidden }
const SEEN_KEY = 'nous_deux_inspirations_vues';   // derniers IDs montrés (privé, sur l'appareil, 30 max)
const BOOKMARKS_KEY = 'nous_deux_envies';         // Mes envies pour plus tard (privé)

// Ce qui demande un partenaire relié (Firebase) n'est proposé qu'une fois les deux comptes reliés.

/* Les 10 textes révisés de la relecture (data/realisations.json → proposedText) :
 * validés par Valérie le 17 décembre 2026 (GRAT05, COMP05, G043, G044, G045, G047, G048, G049, G051, G053). */
const USE_PROPOSED_TEXTS = true;

/** Contexte familial : les inspirations marquées « parents » ne sont proposées que si la personne l'a choisi dans son profil. */
const CONTEXT_KEY = 'nous_deux_contexte';
export const familyContext = () => loadJSON(CONTEXT_KEY, {}).parents === true;
export const setFamilyContext = (on) => saveJSON(CONTEXT_KEY, { ...loadJSON(CONTEXT_KEY, {}), parents: !!on });

/** Enveloppes suggérées par l'appli : elles vivent ici, dans les inspirations (jamais dans les nouveautés). */
const ENV_TITLES = {
  leger: 'Une question toute légère',
  souvenir: 'Une question souvenir',
  reconnaissance: 'Une question qui dit merci',
  profond_tendresse: 'Une question tendre',
  avenir: 'Une question pour demain'
};

/** Familles des petits gestes existants (banque G). */
const GESTE_LABELS = {
  PAR: 'Paroles et reconnaissance', TEM: 'Temps et présence', SOU: 'Soutien et initiatives',
  TEN: 'Tendresse et proximité', ATT: 'Petites attentions', COM: 'Plaisir et complicité'
};

/** Besoins cochés dans Ma météo → familles mises un peu plus en avant (jamais imposées). */
const NEED_BOOST = {
  me_deposer: ['PART', 'SOI'],
  calme: ['SOI', 'MOM'],
  jaser: ['DECO', 'PART'],
  rire_ensemble: ['COMP', 'G:COM'],
  legerete: ['COMP', 'G:COM'],
  du_soutien: ['REC', 'SOI', 'G:SOU'],
  un_calin: ['G:TEN'],
  bouger: ['MOM'],
  cote_a_cote: ['MOM', 'G:TEM'],
  ne_rien_decider: ['SOI', 'MOM'],
  initiative: ['G:SOU', 'G:ATT'],
  moment_apres_dodo: ['MOM', 'G:TEM'],
  relais: ['G:SOU'],
  etre_seul: ['SOI']
};
// « Être seul(e) » : on ne propose rien qui invite au contact.
const SOLO_FAMILIES = new Set(['SOI', 'REC', 'PART', 'GRAT', 'QUIZ']); // QUIZ = quiz « Je me découvre » (privé)

/* v19 — Quiz comme inspiration occasionnelle : environ une fois sur 7 à 10 inspirations, jamais deux de suite,
 * jamais un quiz déjà commencé, jamais un quiz « intention explicite » (UQ01–03, 06, 11, 14). Aucun rappel. */
const QUIZ_SHARE = 0.12;
const QUIZ_ATTEMPTS_KEY = 'nous_deux_quiz_tentatives';
const GARDEN_ROUTES = { pause: '#jardin/pause', reve: '#jardin/reves', rituel: '#jardin/rituels' };
const GARDEN_LABELS = { pause: 'Une pause ensemble', reve: 'Nos rêves et projets', rituel: 'Nos petits rituels' };
const minutes = (t) => { const m = String(t || '').match(/\d+/); return m ? Number(m[0]) : undefined; };

let poolPromise = null;

/** Toutes les inspirations disponibles, normalisées. */
export function loadInspirations() {
  if (!poolPromise) {
    poolPromise = Promise.all([
      loadData('inspirations'), loadData('gestes'), loadData('realisations').catch(() => ({})), loadData('enveloppes'),
      loadData('activites').catch(() => []),
      loadData('decouvertes').catch(() => ({ inspirations: [] })),
      loadData('jardin-idees').catch(() => ({ ideas: [] }))
    ]).then(([insp, gestes, real, envs, acts, quizBank, garden]) => {
      // Titre propre et suites de « Ça me tente » (data/realisations.json). Les textes ne changent pas.
      const withReal = (it) => {
        const r = real[it.id];
        if (!r) return { ...it, modes: [] };
        return {
          ...it,
          title: r.title || it.title,
          text: USE_PROPOSED_TEXTS && r.proposedText ? r.proposedText : it.text,
          modes: r.modes || [],
          shareKind: r.kind || '',
          envelopeText: r.envelopeText || '',
          univers: r.univers || '',
          needsSharedUnivers: !!r.needsSharedUnivers
        };
      };
      const fromBank = insp
        .filter((i) => i.status === 'published' || i.status === 'validated')
        .map((i) => withReal({ ...i, bucket: i.family }));
      const fromGestes = gestes
        .filter((g) => g.status !== 'draft')
        .map((g) => ({
          id: g.id,
          version: g.version,
          type: 'gesture',
          family: g.family,
          bucket: `G:${g.family}`,
          familyLabel: g.familyLabel || GESTE_LABELS[g.family] || 'Petit geste',
          title: g.familyLabel || GESTE_LABELS[g.family] || 'Un petit geste',
          text: g.text,
          timeMax: g.timeMax,
          linkedCards: g.linkedCards || [],
          duo: g.mode === 'D', energyLevel: g.energyLevel, setting: g.setting || [], childrenContext: g.childrenContext,
          action: 'offline'
        })).map(withReal);
      const fromEnvelopes = envs
        .filter((e) => e.status !== 'draft' && !e.optInRequired)
        .map((e) => ({
          id: `ENV:${e.id}`, envId: e.id, type: 'envelope', family: 'ENV', bucket: 'ENV',
          familyLabel: 'Enveloppe à deux', title: ENV_TITLES[e.ambiance] || 'Une enveloppe à ouvrir',
          text: e.text, action: `envelope:${e.ambiance}`, modes: ['enveloppe']
        }));
      // Activités à deux (banque existante) : proposées dans « Passer un moment », pas comme inspiration du jour.
      const fromActivities = acts
        .filter((a) => a.status !== 'draft')
        .map((a) => ({
          id: a.id, type: 'activity', family: 'ACT', bucket: 'ACT', daily: false, duo: true,
          familyLabel: 'Un moment à deux', title: 'Un moment à deux', text: a.text,
          timeMin: a.timeMin, timeMax: a.timeMax, energyLevel: a.energyLevel, budgetBand: a.budgetBand,
          setting: a.setting || [], childrenContext: a.childrenContext, linkedCards: a.linkedCards || [],
          action: 'offline', modes: ['moment', 'inviter']
        }));
      // v19 — Cartes d'inspiration des quiz (IQ01–IQ15) : « Ça me tente » ouvre le quiz exact.
      const fromQuiz = (quizBank.inspirations || []).map((i) => {
        const duo = i.eligibility.startsWith('duo');
        return {
          id: i.id, type: 'quiz', quizId: i.quizId, family: duo ? 'QUIZ2' : 'QUIZ', bucket: duo ? 'QUIZ2' : 'QUIZ',
          familyLabel: duo ? 'Une découverte à deux' : 'Une découverte pour moi', title: i.title, text: i.text,
          timeMax: minutes(i.duration), eligibility: i.eligibility, daily: !i.eligibility.includes('intention'),
          requires: duo ? 'partner' : undefined, duo, modes: ['quiz'], route: `#quiz/${i.quizId}`
        };
      });
      // v19 — Idées du Jardin (JP, JR, JT) : jamais tirées comme inspiration du jour; elles vivent dans le Jardin.
      const fromGarden = (garden.ideas || []).map((g) => ({
        id: g.id, type: 'jardin', gardenKind: g.kind, family: 'JARDIN', bucket: 'JARDIN', daily: false, duo: true,
        familyLabel: GARDEN_LABELS[g.kind], title: g.title, text: g.text, timeMax: minutes(g.time), timeLabel: g.time || '',
        modes: g.kind === 'reve' ? ['vive'] : ['moment', 'inviter'], route: GARDEN_ROUTES[g.kind], action: 'offline'
      }));
      return [...fromBank, ...fromGestes, ...fromEnvelopes, ...fromActivities, ...fromQuiz, ...fromGarden];
    }).catch((err) => { poolPromise = null; throw err; });
  }
  return poolPromise;
}

function isEligible(item, needs) {
  if (item.daily === false) return false; // activités : pas tirées au hasard comme inspiration du jour
  return isShowable(item, needs);
}

/** Peut s'afficher (inspiration choisie par la personne, ex. depuis « Passer un moment »). */
function isShowable(item, needs) {
  if (item.requires === 'partner' && !isLinked()) return false;
  if (item.context?.includes('parents') && !familyContext()) return false;
  // Rien à découvrir tant que l'autre n'a rien partagé de son univers.
  if (item.needsSharedUnivers && (item.modes || []).every((m) => m === 'univers') && !partnerUniversAvailable(item)) return false;
  if (item.type === 'envelope') {
    if (needs.includes('etre_seul')) return false;
    const ex = envelopeExchange(item.envId);
    if (ex && (ex.answered?.[myUid()] || ex.revealed)) return false; // déjà répondue : plus une suggestion
  }
  if (needs.includes('etre_seul') && !SOLO_FAMILIES.has(item.family)) return false;
  return true;
}

/* ---------- Personnalisation douce selon ce que l'autre a choisi de partager ----------
 * Jamais d'après sa météo. Rien n'est imposé : seulement un peu plus de chances. */
export const DIMENSION_BOOST = {
  'Sécurité': ['BES', 'REC', 'G:SOU'],
  'Reconnaissance': ['GRAT', 'G:PAR'],
  'Connexion': ['MOM', 'COMP', 'G:TEM'],
  'Soutien': ['REC', 'G:SOU'],
  'Autonomie': ['SOI', 'G:SOU'],
  'Épanouissement': ['REVE', 'COMP', 'G:COM'],
  'Intimité': ['G:TEN']
};

/** DECO03 demande des préférences partagées; BES01 et BES03, des besoins partagés. */
export function partnerUniversAvailable(item) {
  if (!isLinked()) return false;
  if (item.id === 'DECO03') return partnerItems('pref').length > 0 || partnerItems('quiz').length > 0;
  return partnerItems('need').length > 0;
}

/** Ce que l'autre a exprimé dans sa météo partagée (« ce qui me ferait du bien ») → familles de gestes utiles.
 * On n'interprète jamais l'émotion de la météo elle-même : seulement ce qui a été dit explicitement. */
const PARTNER_NEED_FAMILIES = {
  me_deposer: ['TEM', 'PAR'], calme: ['SOU', 'ATT'], jaser: ['TEM'], rire_ensemble: ['COM'], legerete: ['COM'],
  du_soutien: ['SOU', 'PAR'], un_calin: ['TEN'], bouger: ['COM'], cote_a_cote: ['TEM'], ne_rien_decider: ['SOU'],
  initiative: ['SOU', 'ATT'], moment_apres_dodo: ['TEM', 'TEN'], etre_seul: ['SOU'], relais: []
};

/** Tout ce que l'autre a choisi de partager, prêt pour la personnalisation. Vide si rien n'est partagé. */
export function partnerProfile() {
  const empty = { cards: new Set(), families: new Set(), quizTop: new Set(), dims: [], buckets: new Set(), needFamilies: new Set(), meteoNeeds: [], solo: false, any: false };
  if (!isLinked()) return empty;
  const cards = new Set(partnerItems('pref').map((d) => d.cardId));
  const quizTop = new Set(partnerItems('quiz')[0]?.top || []);
  const families = new Set([...cards].map((id) => String(id).slice(0, 3)));
  const dims = partnerItems('need').map((d) => d.dimension).filter(Boolean);
  const pm = partnerMeteo();
  const meteoNeeds = pm?.needs || [];
  const needFamilies = new Set(meteoNeeds.flatMap((n) => PARTNER_NEED_FAMILIES[n] || []));
  const buckets = new Set();
  families.forEach((f) => buckets.add(`G:${f}`));
  quizTop.forEach((f) => buckets.add(`G:${f}`));
  dims.forEach((d) => (DIMENSION_BOOST[d] || []).forEach((b) => buckets.add(b)));
  needFamilies.forEach((f) => buckets.add(`G:${f}`));
  return {
    cards, families, quizTop, dims, buckets, needFamilies, meteoNeeds,
    solo: meteoNeeds.includes('etre_seul'),
    any: cards.size + quizTop.size + dims.length + meteoNeeds.length > 0
  };
}

/** Familles de connexion d'une idée : la sienne (gestes) ou celles de ses cartes liées (activités). */
const ideaFamilies = (item) => new Set([
  ...(['PAR', 'TEM', 'SOU', 'TEN', 'ATT', 'COM'].includes(item.family) ? [item.family] : []),
  ...(item.linkedCards || []).map((c) => String(c).slice(0, 3))
]);

/**
 * Pertinence d'une idée pour l'autre, d'après ce qu'il ou elle a partagé, avec les raisons à afficher.
 * Une préférence ou un besoin n'est jamais une obligation ni un consentement : c'est seulement un ordre de présentation.
 */
export function scoreForPartner(item, profile, partnerName = 'l’autre') {
  let score = 0;
  const reasons = [];
  const fams = ideaFamilies(item);
  if ((item.linkedCards || []).some((c) => profile.cards.has(c))) { score += 3; reasons.push(`Lié à ce qui touche ${partnerName}`); }
  if ([...fams].some((f) => profile.quizTop.has(f))) { score += 2; reasons.push('Dans ses familles de connexion'); }
  else if ([...fams].some((f) => profile.families.has(f))) { score += 1; }
  if ([...fams].some((f) => profile.needFamilies.has(f))) { score += 2; reasons.push('Selon ce qui lui ferait du bien aujourd’hui'); }
  if (profile.dims.some((d) => (DIMENSION_BOOST[d] || []).includes(item.bucket))) { score += 1; reasons.push('En lien avec un de ses besoins'); }
  if (profile.solo && item.duo) score -= 4; // besoin d'être seul(e) : les attentions discrètes passent devant
  return { score, reasons };
}

/** Choisit une inspiration : diversité des familles, petit coup de pouce selon les besoins, pas de répétition rapprochée. */
export function pickInspiration(pool, { needs = [], excludeIds = [] } = {}) {
  const seen = loadJSON(SEEN_KEY, []);
  const avoid = new Set([...excludeIds, ...seen]);
  let eligible = pool.filter((i) => isEligible(i, needs));
  if (!eligible.length) return null;

  // v19 — De temps en temps seulement, un quiz pas encore commencé (jamais deux de suite).
  const attempts = loadJSON(QUIZ_ATTEMPTS_KEY, {});
  const started = (qid) => Object.keys(attempts[qid]?.answers || {}).length > 0;
  const lastWasQuiz = pool.find((i) => i.id === seen[0])?.type === 'quiz';
  const quizCands = eligible.filter((i) => i.type === 'quiz' && !avoid.has(i.id) && !started(i.quizId));
  const others = eligible.filter((i) => i.type !== 'quiz');
  if (quizCands.length && (!others.length || (!lastWasQuiz && Math.random() < QUIZ_SHARE))) {
    return quizCands[Math.floor(Math.random() * quizCands.length)];
  }
  eligible = others;
  if (!eligible.length) return null;
  let fresh = eligible.filter((i) => !avoid.has(i.id));
  if (!fresh.length) fresh = eligible.filter((i) => !excludeIds.includes(i.id));
  if (!fresh.length) fresh = eligible;

  // 1) choisir une famille (chaque famille a le même poids de base; on évite de répéter la dernière)
  const buckets = [...new Set(fresh.map((i) => i.bucket))];
  const lastBucket = pool.find((i) => i.id === seen[0])?.bucket;
  const boosted = new Set(needs.flatMap((n) => NEED_BOOST[n] || []));
  const profile = partnerProfile();
  const CONTACT = new Set(['MOM', 'COMP', 'G:TEN', 'G:TEM', 'G:COM']);
  const weights = buckets.map((b) => (b === lastBucket && buckets.length > 1 ? 0 : 1)
    * (boosted.has(b) ? 3 : 1)
    * (profile.buckets.has(b) ? 2 : 1)
    * (profile.solo && CONTACT.has(b) ? 0.3 : 1));
  // Les petits gestes (6 familles) ne doivent pas écraser les 10 familles d'inspirations.
  const adjusted = weights.map((w, k) => (buckets[k].startsWith('G:') ? w * 0.5 : w));
  const total = adjusted.reduce((a, b) => a + b, 0) || 1;
  let r = Math.random() * total;
  let bucket = buckets[0];
  for (let k = 0; k < buckets.length; k++) {
    r -= adjusted[k];
    if (r <= 0) { bucket = buckets[k]; break; }
  }
  // 2) une idée dans cette famille; un petit geste relié à une carte que l'autre a partagée a plus de chances.
  const inBucket = fresh.filter((i) => i.bucket === bucket);
  const w = inBucket.map((i) => ((i.linkedCards || []).some((c) => profile.cards.has(c)) ? 3 : 1));
  let r2 = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < inBucket.length; k++) { r2 -= w[k]; if (r2 <= 0) return inBucket[k]; }
  return inBucket[inBucket.length - 1];
}

function remember(id) {
  const seen = loadJSON(SEEN_KEY, []).filter((x) => x !== id);
  seen.unshift(id);
  saveJSON(SEEN_KEY, seen.slice(0, 30));
}

/** L'inspiration du jour reste la même toute la journée, sauf « Autre idée ». */
export async function getTodayInspiration({ needs = [] } = {}) {
  const pool = await loadInspirations();
  const day = loadJSON(DAY_KEY, {});
  if (day.date === todayFr() && day.id) {
    const kept = pool.find((i) => i.id === day.id);
    if (kept && isShowable(kept, needs)) return { item: kept, hidden: !!day.hidden };
  }
  const item = pickInspiration(pool, { needs });
  if (item) { remember(item.id); saveJSON(DAY_KEY, { date: todayFr(), id: item.id, hidden: false }); }
  return { item, hidden: false };
}

export async function nextInspiration({ needs = [], currentId } = {}) {
  const pool = await loadInspirations();
  const item = pickInspiration(pool, { needs, excludeIds: currentId ? [currentId] : [] });
  if (item) { remember(item.id); saveJSON(DAY_KEY, { date: todayFr(), id: item.id, hidden: false }); }
  return item;
}

/** Afficher une inspiration précise (depuis Mes envies pour plus tard). */
export function showInspiration(id) {
  saveJSON(DAY_KEY, { date: todayFr(), id, hidden: false });
}

/** « Pas maintenant » : on met la carte en retrait pour aujourd'hui, sans relance. */
export function setTodayHidden(hidden) {
  const day = loadJSON(DAY_KEY, {});
  saveJSON(DAY_KEY, { ...day, date: todayFr(), hidden });
}

/* ---------- Mes envies pour plus tard (privé, sur l'appareil) ---------- */
export function loadBookmarks() {
  return loadJSON(BOOKMARKS_KEY, []);
}
export function isBookmarked(id) {
  return loadBookmarks().some((b) => b.id === id);
}
export function addBookmark(item, extra = {}) {
  const list = loadBookmarks().filter((b) => b.id !== item.id);
  list.unshift({ id: item.id, version: item.version || 1, savedAt: Date.now(), ...extra });
  saveJSON(BOOKMARKS_KEY, list);
}
export function removeBookmark(id) {
  saveJSON(BOOKMARKS_KEY, loadBookmarks().filter((b) => b.id !== id));
}

/** v19 — Une envie écrite dans mes mots (Nos rêves et projets, fin d'un quiz à deux…). Privée par défaut. */
export function addCustomEnvie({ category = 'reve', title = '', text = '', prompt = '' }) {
  const id = `ENVIE-${Date.now()}`;
  const list = loadBookmarks();
  list.unshift({ id, custom: true, category, title: String(title).slice(0, 120), text: String(text).slice(0, 1000), prompt: String(prompt).slice(0, 300), savedAt: Date.now() });
  saveJSON(BOOKMARKS_KEY, list);
  return id;
}

/** v19 — « J'aimerais te proposer cette idée » : la personne choisit explicitement de publier une envie (fil commun existant).
 * snapshot = { title, text, category, note } : ce qui sera visible, prévisualisé avant l'envoi. Retirable en tout temps. */
export function setEnvieShared(id, shared, snapshot = {}) {
  const list = loadBookmarks();
  const e = list.find((b) => b.id === id);
  if (!e) return;
  if (shared) Object.assign(e, snapshot, { shared: true, sharedAt: Date.now() });
  else { e.shared = false; delete e.sharedAt; }
  saveJSON(BOOKMARKS_KEY, list);
}

/** Rétrocompatibilité : la liste des gestes reste disponible pour d'autres écrans. */
export function loadGestes() {
  return loadData('gestes');
}
