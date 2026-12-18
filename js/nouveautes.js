/*
 * Nouveautés de l'accueil : uniquement de vraies interactions de mon partenaire, lues dans Firebase.
 * Aucune donnée de démonstration. Sans partenaire relié : aucune nouveauté.
 *
 *  - invitation reçue, en attente de ma réponse
 *  - enveloppe dévoilée, pas encore ouverte ici
 *  - enveloppe envoyée par mon partenaire, à laquelle je n'ai pas encore répondu
 *  - mots doux (gratitudes) pas encore lus
 *  - partages personnels (journée, moments à garder) pas encore lus
 *  - météo partagée nouvelle ou changée
 *  - un peu de son univers (besoins, cartes « ce qui me touche », familles du quiz, découvertes confirmées) nouvellement partagé
 *  - v19 : quiz à deux proposé par mon partenaire (pas encore répondu), réponses prêtes à être découvertes,
 *          envie proposée pour plus tard. Jamais rien du journal privé (il n'est pas dans le fil commun).
 *
 * « Déjà vu » est gardé dans nous_deux_vus (privé, synchronisé sur mes appareils).
 */
import { loadJSON, saveJSON } from './utils.js';
import { getPartner, partnerItems, partnerMeteo, envelopeExchanges, invitesList, myUid, isLinked, quizExchanges } from './sync.js';

const VUS_KEY = 'nous_deux_vus';

function loadVus() {
  const v = loadJSON(VUS_KEY, {});
  if (!v._since) {
    // Premier lancement de cette version : ce qui existait avant n'est pas une nouveauté.
    v._since = Date.now();
    saveJSON(VUS_KEY, v);
  }
  return v;
}

/** Marque comme vu (clé → horodatage de ce qui a été vu). */
export function markSeen(entries) {
  const v = loadVus();
  let changed = false;
  Object.entries(entries).forEach(([k, ts]) => {
    const val = ts || Date.now();
    if ((v[k] || 0) < val) { v[k] = val; changed = true; }
  });
  if (changed) saveJSON(VUS_KEY, v);
}

const unseen = (v, key, ts) => (ts || 0) > (v._since || 0) && (v[key] || 0) < (ts || 1);

export const feedKey = (d) => `feed:${d.id}`;

/** Partages du partenaire pas encore vus (pour marquer « vu » ceux qu'un écran affiche). */
export function unseenPartnerItems(kinds) {
  const v = loadVus();
  return kinds.flatMap((k) => partnerItems(k)).filter((d) => unseen(v, feedKey(d), d.ts));
}

export function nouveautes() {
  if (!isLinked()) return [];
  const v = loadVus();
  const me = myUid();
  const partner = getPartner();
  const out = [];

  invitesList()
    .filter((i) => i.to === me && i.status === 'pending')
    .forEach((i) => out.push({ type: 'invite', key: `inv:${i.id}`, item: i, partner }));

  envelopeExchanges()
    .filter((e) => e.revealed && unseen(v, `envr:${e.id}`, e.revealedAt))
    .forEach((e) => out.push({ type: 'reveal', key: `envr:${e.id}`, item: e, partner }));

  envelopeExchanges()
    .filter((e) => !e.revealed && e.from === partner.uid && !e.answered?.[me])
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .forEach((e) => out.push({ type: 'envelope', key: `env:${e.id}`, item: e, partner }));

  const grats = partnerItems('gratitude').filter((d) => unseen(v, feedKey(d), d.ts));
  if (grats.length) out.push({ type: 'gratitude', key: 'grat', items: grats, partner });

  const shares = [...partnerItems('note'), ...partnerItems('story')]
    .filter((d) => unseen(v, feedKey(d), d.ts))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  if (shares.length) out.push({ type: 'share', key: 'share', items: shares, partner });

  quizExchanges()
    .filter((x) => x.revealed && unseen(v, `qzr:${x.id}`, x.revealedAt))
    .forEach((x) => out.push({ type: 'quiz-reveal', key: `qzr:${x.id}`, item: x, partner }));
  quizExchanges()
    .filter((x) => !x.revealed && x.from === partner.uid && !x.answered?.[me] && unseen(v, `qz:${x.id}`, x.createdAt))
    .forEach((x) => out.push({ type: 'quiz-invite', key: `qz:${x.id}`, item: x, partner }));

  const envies = partnerItems('envie').filter((d) => unseen(v, feedKey(d), d.ts));
  if (envies.length) out.push({ type: 'envie', key: 'envie', items: envies, partner });

  const univers = ['need', 'pref', 'quiz', 'decouverte'].flatMap((k) => partnerItems(k)).filter((d) => unseen(v, feedKey(d), d.ts));
  if (univers.length) out.push({ type: 'univers', key: 'univers', items: univers, partner });

  const pm = partnerMeteo();
  if (pm && unseen(v, `meteo:${partner.uid}`, pm.updatedAt)) {
    out.push({ type: 'meteo', key: `meteo:${partner.uid}`, item: pm, partner });
  }
  return out;
}

/** La météo du partenaire est-elle encore « nouvelle » (affichée en carte Nouveauté plutôt qu'en pastille)? */
export function partnerMeteoIsNew() {
  const p = getPartner();
  const pm = partnerMeteo();
  return !!(p && pm && unseen(loadVus(), `meteo:${p.uid}`, pm.updatedAt));
}
