// « Une inspiration pour aujourd'hui » — moteur déterministe et local.
// Sources : data/inspirations.json (10 familles) + data/gestes.json (petits gestes existants, réutilisés tels quels).
// La météo intérieure n'influence pas le choix. Seuls les besoins cochés par la personne orientent doucement.
// Rien ici n'est un score, une tâche ou une mesure de la relation.
import { loadData, loadJSON, saveJSON, todayFr } from './utils.js';
import { isLinked, envelopeExchange, myUid } from './sync.js';

const DAY_KEY = 'nous_deux_inspiration_jour';     // { date, id, hidden }
const SEEN_KEY = 'nous_deux_inspirations_vues';   // derniers IDs montrés (privé, sur l'appareil, 30 max)
const BOOKMARKS_KEY = 'nous_deux_envies';         // Mes envies pour plus tard (privé)

// Ce qui demande un partenaire relié (Firebase) n'est proposé qu'une fois les deux comptes reliés.

/* Les 10 textes révisés proposés dans la relecture (data/realisations.json → proposedText)
 * ne s'affichent qu'une fois validés. Passer à true pour les publier. */
const USE_PROPOSED_TEXTS = false;

/** Contexte familial : les inspirations marquées « parents » ne sont proposées que si c'est pertinent. */
const CONTEXT_KEY = 'nous_deux_contexte';
export const familyContext = () => loadJSON(CONTEXT_KEY, { parents: true }).parents !== false;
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
const SOLO_FAMILIES = new Set(['SOI', 'REC', 'PART', 'GRAT']);

let poolPromise = null;

/** Toutes les inspirations disponibles, normalisées. */
export function loadInspirations() {
  if (!poolPromise) {
    poolPromise = Promise.all([
      loadData('inspirations'), loadData('gestes'), loadData('realisations').catch(() => ({})), loadData('enveloppes')
    ]).then(([insp, gestes, real, envs]) => {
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
          action: 'offline'
        })).map(withReal);
      const fromEnvelopes = envs
        .filter((e) => e.status !== 'draft' && !e.optInRequired)
        .map((e) => ({
          id: `ENV:${e.id}`, envId: e.id, type: 'envelope', family: 'ENV', bucket: 'ENV',
          familyLabel: 'Enveloppe à deux', title: ENV_TITLES[e.ambiance] || 'Une enveloppe à ouvrir',
          text: e.text, action: `envelope:${e.ambiance}`, modes: ['enveloppe']
        }));
      return [...fromBank, ...fromGestes, ...fromEnvelopes];
    }).catch((err) => { poolPromise = null; throw err; });
  }
  return poolPromise;
}

function isEligible(item, needs) {
  if (item.requires === 'partner' && !isLinked()) return false;
  if (item.context?.includes('parents') && !familyContext()) return false;
  // Nos univers ne partage pas encore les besoins et préférences de l'autre : rien à découvrir pour l'instant.
  if (item.needsSharedUnivers && (item.modes || []).every((m) => m === 'univers')) return false;
  if (item.type === 'envelope') {
    if (needs.includes('etre_seul')) return false;
    const ex = envelopeExchange(item.envId);
    if (ex && (ex.answered?.[myUid()] || ex.revealed)) return false; // déjà répondue : plus une suggestion
  }
  if (needs.includes('etre_seul') && !SOLO_FAMILIES.has(item.family)) return false;
  return true;
}

/** Choisit une inspiration : diversité des familles, petit coup de pouce selon les besoins, pas de répétition rapprochée. */
export function pickInspiration(pool, { needs = [], excludeIds = [] } = {}) {
  const seen = loadJSON(SEEN_KEY, []);
  const avoid = new Set([...excludeIds, ...seen]);
  let eligible = pool.filter((i) => isEligible(i, needs));
  if (!eligible.length) return null;
  let fresh = eligible.filter((i) => !avoid.has(i.id));
  if (!fresh.length) fresh = eligible.filter((i) => !excludeIds.includes(i.id));
  if (!fresh.length) fresh = eligible;

  // 1) choisir une famille (chaque famille a le même poids de base; on évite de répéter la dernière)
  const buckets = [...new Set(fresh.map((i) => i.bucket))];
  const lastBucket = pool.find((i) => i.id === seen[0])?.bucket;
  const boosted = new Set(needs.flatMap((n) => NEED_BOOST[n] || []));
  const weights = buckets.map((b) => (b === lastBucket && buckets.length > 1 ? 0 : 1) * (boosted.has(b) ? 3 : 1));
  // Les petits gestes (6 familles) ne doivent pas écraser les 10 familles d'inspirations.
  const adjusted = weights.map((w, k) => (buckets[k].startsWith('G:') ? w * 0.5 : w));
  const total = adjusted.reduce((a, b) => a + b, 0) || 1;
  let r = Math.random() * total;
  let bucket = buckets[0];
  for (let k = 0; k < buckets.length; k++) {
    r -= adjusted[k];
    if (r <= 0) { bucket = buckets[k]; break; }
  }
  // 2) une idée au hasard dans cette famille
  const inBucket = fresh.filter((i) => i.bucket === bucket);
  return inBucket[Math.floor(Math.random() * inBucket.length)];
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
    if (kept && isEligible(kept, needs)) return { item: kept, hidden: !!day.hidden };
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
export function addBookmark(item) {
  const list = loadBookmarks().filter((b) => b.id !== item.id);
  list.unshift({ id: item.id, version: item.version || 1, savedAt: Date.now() });
  saveJSON(BOOKMARKS_KEY, list);
}
export function removeBookmark(id) {
  saveJSON(BOOKMARKS_KEY, loadBookmarks().filter((b) => b.id !== id));
}

/** Rétrocompatibilité : la liste des gestes reste disponible pour d'autres écrans. */
export function loadGestes() {
  return loadData('gestes');
}
