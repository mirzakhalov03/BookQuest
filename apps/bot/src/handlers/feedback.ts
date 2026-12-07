import type { Context, MiddlewareFn } from 'telegraf';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  closeFeedbackSession,
  inFeedbackSession,
  openFeedbackSession,
  sessionRating,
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

/** While in the feedback chat, every message goes to the organizers; otherwise falls through. */
export const handleFeedbackMessage: MiddlewareFn<Context> = async (ctx, next) => {
  if (!ctx.from || !ctx.message || !inFeedbackSession(ctx.from.id)) return next();

  const { from, message } = ctx;
  const header = TEXTS.feedbackNewMessageHeader(sender(from), sessionRating(from.id));
  const options = { replyMarkup: feedbackReplyKeyboard(from.id).reply_markup, quote: true };

  void queueGroupPost(() => relay(ctx.telegram, env.ADMIN_CHAT_ID!, message, header, options))
    .then(
      () => confirmReceived(ctx, from.id, message.message_id),
      async (error: unknown) => {
        logger.error({ err: error, telegramUserId: String(from.id) }, 'Could not relay feedback');
        await ctx.reply(TEXTS.feedbackFailed);
      }
    )
    .catch((error: unknown) => logger.warn({ err: error }, 'Could not confirm feedback'));
};

/** Only after the group has it, so a thank-you never covers a lost message. */
async function confirmReceived(ctx: Context, userId: number, messageId: number): Promise<void> {
  await react(ctx.telegram, ctx.chat!.id, messageId);
  if (takeOwedThanks(userId)) await ctx.reply(TEXTS.opinionThanks, moreOpinionKeyboard);
}
