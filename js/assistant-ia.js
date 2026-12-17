// Point d'entrée pour l'assistant IA (Phase 1B via Cloud Functions + Gemini)
export const NEED_REFLECTION_QUESTIONS = [
  "Comment reconnais-tu que ce besoin est nourri?",
  "Qu'est-ce qui le fragilise?",
  "Comment arrives-tu déjà à en prendre soin toi-même?",
  "Quelle place souhaites-tu que ton partenaire y occupe?",
  "Quelles autres personnes ou occupations contribuent à ton bien-être?",
  "Qu'aimerais-tu que ton partenaire comprenne, sans nécessairement lui demander d'agir?"
];

export function askAssistantStub() {
  return {
    status: 'phase-1b',
    message: "L'assistant de réflexion sera branché côté serveur (Cloud Functions + Gemini)."
  };
}
