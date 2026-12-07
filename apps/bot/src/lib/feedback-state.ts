/**
 * In memory on purpose: one long-polling process, and losing this on restart
 * costs a tap at most (the exit button and /start always work, and a stale
 * reply prompt is detected and explained).
 */

/** Participants currently in the feedback chat → the stars they just gave, if that's how they got here. */
const sessions = new Map<number, number | null>();

// An organizer's answer reopens the chat without stars; the ones already known stay.
export const openFeedbackSession = (userId: number, rating?: number): void =>
  void sessions.set(userId, rating ?? sessions.get(userId) ?? null);
export const sessionRating = (userId: number) => sessions.get(userId) ?? null;
export const closeFeedbackSession = (userId: number) => {
  sessions.delete(userId);
  owedThanks.delete(userId);
};
export const inFeedbackSession = (userId: number) => sessions.has(userId);

/** People asked why they gave their stars, and not yet thanked for answering. */
const owedThanks = new Set<number>();

export function askForOpinion(userId: number, rating: number): void {
  openFeedbackSession(userId, rating);
  owedThanks.add(userId);
}
/** True once per rating, so a thought split over several messages gets one thank-you. */
export const takeOwedThanks = (userId: number) => owedThanks.delete(userId);

/** Reply-prompt message id in the group → the participant it answers. */
const prompts = new Map<number, number>();
// Unanswered prompts would otherwise pile up forever.
const PROMPT_CAP = 500;

export function rememberPrompt(promptMessageId: number, userId: number): void {
  prompts.set(promptMessageId, userId);
  if (prompts.size > PROMPT_CAP) prompts.delete(prompts.keys().next().value!);
}

/** One answer per tap, so a second message can't slip through by accident. */
export function takePrompt(promptMessageId: number): number | undefined {
  const userId = prompts.get(promptMessageId);
  prompts.delete(promptMessageId);
  return userId;
}
