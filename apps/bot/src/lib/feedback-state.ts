/**
 * In memory on purpose: one long-polling process, and losing this on restart
 * costs a tap at most (the exit button and /start always work, and a stale
 * reply prompt is detected and explained).
 */

/** Participants currently in the feedback chat. Private, unless `opinions` says otherwise. */
const sessions = new Set<number>();

/** Asked what they think of the project: until `publicUntil`, what they write also goes to the public chat. */
const opinions = new Map<number, { rating: number | null; publicUntil: number; owedThanks: boolean }>();
const ANSWER_WITHIN_MS = 24 * 60 * 60 * 1000;
// Long enough to finish a thought over several messages; a later question is then private again.
const FOLLOW_UP_MS = 5 * 60 * 1000;

const endOpinion = (userId: number): void => {
  const opinion = opinions.get(userId);
  if (opinion) opinions.set(userId, { ...opinion, publicUntil: 0, owedThanks: false });
};

/** A private conversation: their own question, or an organizer's answer to write back to. */
export function openFeedbackSession(userId: number): void {
  sessions.add(userId);
  endOpinion(userId);
}
export function closeFeedbackSession(userId: number): void {
  sessions.delete(userId);
  endOpinion(userId);
}
export const inFeedbackSession = (userId: number) => sessions.has(userId);

/** Without a rating, the one already known stays. */
export function askForOpinion(userId: number, rating = opinions.get(userId)?.rating ?? null): void {
  sessions.add(userId);
  opinions.set(userId, { rating, publicUntil: Date.now() + ANSWER_WITHIN_MS, owedThanks: true });
}

/** The opinion this message belongs to, or null when it's private. */
export function takeOpinionMessage(userId: number): { rating: number | null } | null {
  const opinion = opinions.get(userId);
  if (!opinion || opinion.publicUntil < Date.now()) return null;
  opinion.publicUntil = Date.now() + FOLLOW_UP_MS;
  return { rating: opinion.rating };
}

/** True once per ask, so a thought split over several messages gets one thank-you. */
export function takeOwedThanks(userId: number): boolean {
  const opinion = opinions.get(userId);
  if (!opinion?.owedThanks) return false;
  opinion.owedThanks = false;
  return true;
}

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
