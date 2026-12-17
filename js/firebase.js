// Configuration Firebase du projet dédié à « Nous deux ».
// Firebase → Paramètres du projet → Général → « Vos applications » → Config.
// Ces valeurs ne sont pas secrètes : elles peuvent être publiées sur GitHub.
// La sécurité vient des règles (firestore.rules), pas de ces clés.
export const firebaseConfig = {
  apiKey: "VOTRE_API_KEY",
  authDomain: "VOTRE_PROJET.firebaseapp.com",
  projectId: "VOTRE_PROJET",
  storageBucket: "VOTRE_PROJET.firebasestorage.app",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxx"
};

// Clé publique pour les notifications (Web Push).
// Firebase → Paramètres du projet → Cloud Messaging → « Certificats Web Push » → Générer.
export const VAPID_KEY = "VOTRE_CLE_VAPID";

export const isFirebaseConfigured = () =>
  !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("VOTRE_");

export const isPushConfigured = () =>
  !!VAPID_KEY && !VAPID_KEY.startsWith("VOTRE_");
