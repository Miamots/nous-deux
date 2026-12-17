/* Section « Compte et partenaire » du panneau profil. */
import { esc, toast } from './utils.js';
import {
  syncStatus, signIn, signOutUser, createInvite, joinCouple,
  pushSupport, registerPush, unregisterPush
} from './sync.js';

const busy = (btn, on) => { if (btn) { btn.disabled = on; btn.setAttribute('aria-busy', on); } };

function frenchError(err) {
  const code = err?.code || '';
  if (code === 'auth/unauthorized-domain') return 'Cette adresse n’est pas autorisée dans Firebase (Authentication → Paramètres → Domaines autorisés).';
  if (code === 'auth/network-request-failed' || code === 'unavailable') return 'Pas de connexion pour l’instant. Réessaie dans un moment.';
  if (code === 'permission-denied') return 'Accès refusé. Les règles Firestore sont-elles bien publiées?';
  return err?.message || 'Une erreur est survenue.';
}

function pushBlock(s) {
  const support = pushSupport();
  if (support === 'not-configured') return '<p class="helper-note">Notifications : la clé Web Push n’est pas encore ajoutée dans <code>js/firebase.js</code>.</p>';
  if (support === 'ios-install') return '<p class="helper-note">Sur iPhone, ajoute d’abord l’appli à ton écran d’accueil (Partager → « Sur l’écran d’accueil »), puis ouvre-la depuis l’icône pour activer les notifications.</p>';
  if (support === 'unsupported') return '<p class="helper-note">Ce navigateur ne permet pas les notifications.</p>';
  if (s.push === 'denied') return '<p class="helper-note">Les notifications sont bloquées pour cette appli. Tu peux les réautoriser dans les réglages du navigateur ou du téléphone.</p>';
  if (s.push === 'on') return `
    <p class="helper-note">🔔 Notifications activées sur cet appareil.</p>
    <button class="btn" id="btn-push-off">Désactiver sur cet appareil</button>`;
  return `
    <p class="helper-note">Reçois une petite notification quand ${esc(s.partner?.name || 'ton partenaire')} partage quelque chose. Le contenu n’apparaît pas sur l’écran verrouillé.</p>
    <button class="btn btn-primary" id="btn-push-on" ${s.push === 'busy' ? 'disabled' : ''}>Activer les notifications</button>`;
}

export function accountHTML() {
  const s = syncStatus();
  if (s.status === 'off') {
    return '<p class="helper-note">Mode démo : tes données restent sur cet appareil. Pour synchroniser, ajoute les clés Firebase dans <code>js/firebase.js</code>.</p>';
  }
  if (s.status === 'loading') return '<p class="helper-note">Connexion en cours…</p>';
  if (s.status === 'unavailable') return '<p class="helper-note">Hors connexion : tes données restent sur cet appareil. La synchronisation reprendra à la prochaine ouverture avec du réseau.</p>';
  if (s.status === 'signed-out') {
    return `
      <p class="helper-note">Connecte-toi pour retrouver tes données sur tous tes appareils et partager avec ton partenaire ce que tu choisis.</p>
      <button class="btn btn-primary" id="btn-signin">Se connecter avec Google</button>`;
  }

  let couple;
  if (s.couple && s.partner) {
    couple = `
      <p class="card-text" style="margin:0 0 8px;">Relié·e à <strong>${esc(s.partner.name)}</strong> ♥</p>
      <p class="helper-note">Seul ce que tu choisis de partager lui est visible. Le reste ne quitte pas ton compte.</p>
      ${pushBlock(s)}`;
  } else if (s.couple) {
    couple = `
      <p class="helper-note">Donne ce code à ton partenaire. Dans son appli : profil → « J’ai un code ».</p>
      <p class="invite-code" aria-label="Code d'invitation">${esc(s.coupleId.replace(/(.{4})/, '$1 '))}</p>
      <div class="btn-row"><button class="btn" id="btn-share-code">Envoyer le code</button></div>
      <p class="helper-note">En attente de ton partenaire…</p>`;
  } else {
    couple = `
      <p class="helper-note">Reliez vos deux comptes une seule fois. L’un crée le code, l’autre le saisit.</p>
      <div class="btn-row"><button class="btn btn-primary" id="btn-invite">Créer un code d’invitation</button></div>
      <label class="field-label" for="join-code" style="margin-top:12px;">J’ai un code</label>
      <div class="btn-row" style="align-items:center;">
        <input id="join-code" class="text-input" style="flex:1; margin:0; text-transform:uppercase; letter-spacing:.12em;" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="XXXX XXXX" />
        <button class="btn" id="btn-join">Rejoindre</button>
      </div>`;
  }

  return `
    <p class="helper-note">Connecté·e : ${esc(s.user?.email || s.user?.name || '')}</p>
    <div class="account-couple">${couple}</div>
    ${s.error && !String(s.error).startsWith('push:') ? `<p class="helper-note" style="color:var(--terracotta, #b5543c);">${esc(frenchError({ code: s.error, message: s.error }))}</p>` : ''}
    <button class="link-btn" id="btn-signout" style="margin-top:10px;">Se déconnecter</button>`;
}

export function bindAccount(root, refresh) {
  const $ = (sel) => root.querySelector(sel);
  const run = async (btn, fn) => {
    busy(btn, true);
    try { await fn(); } catch (err) { console.warn(err); toast(frenchError(err), { duration: 6000 }); }
    busy(btn, false);
    refresh();
  };

  $('#btn-signin')?.addEventListener('click', (e) => run(e.currentTarget, signIn));
  $('#btn-signout')?.addEventListener('click', (e) => run(e.currentTarget, async () => {
    if (!confirm('Se déconnecter sur cet appareil? Tes données restent dans ton compte.')) return;
    await signOutUser();
  }));
  $('#btn-invite')?.addEventListener('click', (e) => run(e.currentTarget, createInvite));
  $('#btn-join')?.addEventListener('click', (e) => run(e.currentTarget, async () => {
    await joinCouple($('#join-code')?.value);
    toast('Vos deux comptes sont reliés ♥');
  }));
  $('#join-code')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btn-join')?.click(); });
  $('#btn-share-code')?.addEventListener('click', async () => {
    const code = syncStatus().coupleId;
    const text = `Mon code pour relier nos comptes dans « Nous deux » : ${code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(code); toast('Code copié.'); }
    } catch {}
  });
  $('#btn-push-on')?.addEventListener('click', (e) => run(e.currentTarget, async () => {
    const r = await registerPush();
    if (r === 'on') toast('Notifications activées.');
    else if (r === 'off') toast('Les notifications n’ont pas pu être activées. Réessaie plus tard.');
  }));
  $('#btn-push-off')?.addEventListener('click', (e) => run(e.currentTarget, unregisterPush));
}
