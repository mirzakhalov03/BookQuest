import type { Context, MiddlewareFn } from 'telegraf';
import type { Message, User } from 'telegraf/types';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { publishOpinion, toBotUserUpsertPayload } from '../lib/api-client.js';
import {
  askForOpinion,
  closeFeedbackSession,
  inFeedbackSession,
  openFeedbackSession,
  takeOpinionMessage,
  takeOwedThanks
} from '../lib/feedback-state.js';
import { queueGroupPost } from '../lib/group-queue.js';
import { sender } from '../lib/html.js';
import { relay } from '../lib/relay.js';
import { react } from '../lib/react.js';
import { feedbackKeyboard, feedbackReplyKeyboard, mainKeyboard, moreOpinionKeyboard } from '../keyboards.js';
import { TEXTS } from '../texts.js';

/** From the reply-keyboard button or a broadcast's inline one; same chat either way. */
export async function handleFeedbackOpen(ctx: Context): Promise<void> {
  // An unanswered callback leaves the button spinning.
  if (ctx.callbackQuery) await ctx.answerCbQuery();
  if (!ctx.from) return;
  openFeedbackSession(ctx.from.id);
  await ctx.reply(TEXTS.feedbackIntro, feedbackKeyboard);
}

export async function handleFeedbackClose(ctx: Context): Promise<void> {
  if (!ctx.from) return;
  closeFeedbackSession(ctx.from.id);
  await ctx.reply(TEXTS.feedbackClosed, mainKeyboard);
}

/** The button under the thank-you: one more opinion, public like the first. */
export async function handleMoreOpinion(ctx: Context): Promise<void> {
  await ctx.answerCbQuery();
  if (!ctx.from) return;
  askForOpinion(ctx.from.id);
  await ctx.reply(TEXTS.moreOpinionPrompt);
}

/** While in the feedback chat, every message goes to the organizers; otherwise falls through. */
export const handleFeedbackMessage: MiddlewareFn<Context> = async (ctx, next) => {
  if (!ctx.from || !ctx.message || !inFeedbackSession(ctx.from.id)) return next();
  // Not awaited: the group's queue can be long, and everyone else's updates would wait with it.
  void passOn(ctx, ctx.from, ctx.message).catch((error: unknown) =>
    logger.warn({ err: error }, 'Could not confirm feedback')
  );
};

async function passOn(ctx: Context, from: User, message: Message): Promise<void> {
  const opinion = takeOpinionMessage(from.id);
  const publicId = opinion ? await publish(from, message) : null;
  const header = opinion
    ? TEXTS.groupOpinionHeader(sender(from), opinion.rating)
    : TEXTS.feedbackNewMessageHeader(sender(from));
  const options = { replyMarkup: feedbackReplyKeyboard(from.id, publicId).reply_markup, quote: true };

  try {
    await queueGroupPost(() => relay(ctx.telegram, env.ADMIN_CHAT_ID!, message, header, options));
  } catch (error) {
    logger.error({ err: error, telegramUserId: String(from.id), publicId }, 'Could not relay feedback');
    // Already in the app: asking them to send it again would post it twice.
    if (!publicId) {
      await ctx.reply(TEXTS.feedbackFailed);
      return;
    }
  }
  await react(ctx.telegram, message.chat.id, message.message_id);
  if (takeOwedThanks(from.id)) await ctx.reply(TEXTS.opinionThanks, moreOpinionKeyboard);
}

/** The public chat is text only: photos, voice and mistyped commands stay with the organizers. */
async function publish(from: User, message: Message): Promise<string | null> {
  if (!('text' in message) || message.text.startsWith('/')) return null;
  return publishOpinion({ ...toBotUserUpsertPayload(from), body: message.text });
}
