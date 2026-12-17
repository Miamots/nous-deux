/*
 * Cloud Functions de « Nous deux »
 *
 * notifyPartner : quand un élément du fil commun (couples/{code}/feed/{id}) est créé ou modifié,
 * on prévient l'autre personne du couple par une notification sur ses appareils.
 *  - nouveau partage, moment, mot doux       → l'autre est prévenu·e
 *  - météo partagée (nouvelle ou changée)    → l'autre est prévenu·e, au plus une fois par 10 minutes
 *  - cœur ou réponse sur un partage          → l'auteur est prévenu·e
 * Le texte du partage n'est jamais mis dans la notification (écran verrouillé).
 *
 * À venir (squelette d'origine) : submitEnvelope / revealEnvelope, unlinkCouple, assistantReflect.
 */
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();
const db = getFirestore();

// La région doit correspondre à l'emplacement de la base Firestore.
// nam5 (États-Unis, multirégion) → us-central1 ; northamerica-northeast1 (Montréal) → même nom.
setGlobalOptions({ region: 'northamerica-northeast1', maxInstances: 5 }); // Montréal, comme la base Firestore

const METEO_PAUSE_MS = 10 * 60 * 1000;

const NEW_ITEM = {
  note: { body: (n) => `${n} t’a partagé un petit morceau de sa journée.`, url: './#souvenirs' },
  story: { body: (n) => `${n} a gardé un moment dans votre histoire.`, url: './#souvenirs' },
  gratitude: { body: (n) => `${n} a déposé un mot doux pour toi.`, url: './#souvenirs' },
  meteo: { body: (n) => `${n} a partagé sa météo intérieure.`, url: './#accueil' }
};

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

exports.notifyPartner = onDocumentWritten('couples/{coupleId}/feed/{itemId}', async (event) => {
  const before = event.data?.before?.exists ? event.data.before.data() : null;
  const after = event.data?.after?.exists ? event.data.after.data() : null;
  if (!after) return; // suppression : rien à annoncer

  const { coupleId, itemId } = event.params;
  const coupleSnap = await db.doc(`couples/${coupleId}`).get();
  const couple = coupleSnap.data();
  if (!couple || !Array.isArray(couple.members)) return;

  const author = after.author;
  const other = couple.members.find((m) => m !== author);
  if (!other) return;
  const nameOf = (uid) => couple.names?.[uid] || 'Ton partenaire';

  let to = null;
  let body = '';
  let url = './#souvenirs';
  let tag;

  if (before && after.partnerReply && after.partnerReply !== before.partnerReply) {
    to = author; body = `${nameOf(other)} a répondu à ton partage.`;
  } else if (before && after.partnerHeart && !before.partnerHeart) {
    to = author; body = `${nameOf(other)} a mis un cœur sur ton partage.`; tag = `coeur-${itemId}`;
  } else if (after.kind === 'meteo') {
    const changed = !before || !same(before.weathers, after.weathers) || !same(before.needs, after.needs) || before.note !== after.note;
    if (!changed) return;
    // Une seule notification météo par 10 minutes (on tâtonne souvent en la choisissant).
    const gate = db.doc(`couples/${coupleId}/notifState/${itemId}`);
    const allowed = await db.runTransaction(async (tx) => {
      const last = (await tx.get(gate)).data()?.lastAt || 0;
      if (Date.now() - last < METEO_PAUSE_MS) return false;
      tx.set(gate, { lastAt: Date.now() });
      return true;
    });
    if (!allowed) return;
    to = other; body = NEW_ITEM.meteo.body(nameOf(author)); url = NEW_ITEM.meteo.url; tag = `meteo-${author}`;
  } else if (!before && NEW_ITEM[after.kind]) {
    to = other; body = NEW_ITEM[after.kind].body(nameOf(author)); url = NEW_ITEM[after.kind].url;
  } else {
    return;
  }

  const tokensSnap = await db.collection(`users/${to}/tokens`).get();
  if (tokensSnap.empty) return;
  const tokens = tokensSnap.docs.map((d) => d.id);

  const data = { title: 'Nous deux', body, url };
  if (tag) data.tag = tag;

  const res = await getMessaging().sendEachForMulticast({
    tokens,
    data,
    webpush: { headers: { Urgency: 'high', TTL: String(24 * 3600) } }
  });

  // Les appareils désinstallés ou désabonnés sont retirés.
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error?.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
      dead.push(tokensSnap.docs[i].ref.delete());
    } else if (r.error) {
      logger.warn('Envoi refusé', code, r.error.message);
    }
  });
  await Promise.all(dead);
  logger.info(`Notification ${after.kind} → ${res.successCount}/${tokens.length} appareil(s)`);
});
