// Configuration Firebase du projet dédié à « Nous deux ».
// Firebase → Paramètres du projet → Général → « Vos applications » → Config.
// Ces valeurs ne sont pas secrètes : elles peuvent être publiées sur GitHub.
// La sécurité vient des règles (firestore.rules), pas de ces clés.
export const firebaseConfig = {
  apiKey: "AIzaSyD9kIj5XhMAELK8QzSmgu7sCoLySNNI7L4",
  authDomain: "nous-deux-ddb68.firebaseapp.com",
  projectId: "nous-deux-ddb68",
  storageBucket: "nous-deux-ddb68.firebasestorage.app",
  messagingSenderId: "725892952064",
  appId: "1:725892952064:web:2f287a7dbeed8a872c28e5"
};

// Clé publique pour les notifications (Web Push).
// Firebase → Paramètres du projet → Cloud Messaging → « Certificats Web Push » → Générer.
export const VAPID_KEY = "BMM43hCpfyAgLdIMbx_gsGxBUTdoejmbiZroOrEhcSMlnTncb6yevr8IGmKncqj0ZHKbXqvO4KJqhR9wjU6cPyA";

export const isFirebaseConfigured = () =>
  !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("VOTRE_");

export const isPushConfigured = () =>
  !!VAPID_KEY && !VAPID_KEY.startsWith("VOTRE_");
