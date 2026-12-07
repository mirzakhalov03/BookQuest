import type { Context } from 'telegraf';
import type { InlineKeyboardMarkup } from 'telegraf/types';
import { RATING_ACTION, ratingAction, type BotRatingResult } from '@bookquest/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { submitRating, toBotUserUpsertPayload } from '../lib/api-client.js';
import { askForOpinion } from '../lib/feedback-state.js';
import { queueGroupPost } from '../lib/group-queue.js';
import { escapeHtml, sender } from '../lib/html.js';
import { feedbackEnabled, feedbackReplyKeyboard } from '../keyboards.js';
import { TEXTS } from '../texts.js';

/** A tapped star: save it, tell the organizers, then ask for the words behind it. */
export async function handleRating(ctx: Context & { match: RegExpExecArray }): Promise<void> {
  if (!ctx.from) return;
  const result = await submitRating({ ...toBotUserUpsertPayload(ctx.from), score: Number(ctx.match[1]) });
  if (!result) {
    await ctx.answerCbQuery(TEXTS.ratingFailed, { show_alert: true });
    return;
  }

  // Cosmetic from here: the rating is saved, so a Telegram hiccup in one step mustn't stop the next.
  await attempt('answer', ctx.answerCbQuery(result.isNew ? TEXTS.ratingSaved(result.score) : TEXTS.ratingAlready(result.score)));
  await attempt('lock', lockStars(ctx, result.score));
  if (!result.isNew) return;

  if (!feedbackEnabled) {
    await ctx.reply(TEXTS.ratingThanks);
    return;
  }
  void attempt('group', queueGroupPost(() => postToGroup(ctx, result)));
  // The answer travels through the feedback chat, so organizers can reply to it.
  askForOpinion(ctx.from.id, result.score);
  await ctx.reply(TEXTS.ratingPrompt);
}

async function attempt(step: string, work: Promise<unknown>): Promise<void> {
  await work.catch((error: unknown) => logger.warn({ err: error, step }, 'Rating step failed'));
}

/** The row of stars becomes the one they picked; any other button under the message stays. */
async function lockStars(ctx: Context, score: number): Promise<void> {
  const message = ctx.callbackQuery?.message;
  const rows = message && 'reply_markup' in message ? message.reply_markup?.inline_keyboard : undefined;
  // One star left means it's already locked; Telegram rejects an edit that changes nothing.
  const isStars = (row: InlineKeyboardMarkup['inline_keyboard'][number]) =>
    row.length > 1 && row.every((button) => 'callback_data' in button && RATING_ACTION.test(button.callback_data));
  if (!rows?.some(isStars)) return;

  const chosen = [{ text: TEXTS.ratingChosen(score), callback_data: ratingAction(score) }];
  await ctx.editMessageReplyMarkup({ inline_keyboard: rows.map((row) => (isStars(row) ? chosen : row)) });
}

async function postToGroup(ctx: Context, { score, participant, average, count }: BotRatingResult): Promise<void> {
  const lines = [
    TEXTS.groupRatingHeader(score),
    sender(ctx.from!),
    participant
      ? TEXTS.groupRatingParticipant(participant.number, escapeHtml(participant.fullName))
      : TEXTS.groupRatingUnregistered,
    TEXTS.groupRatingAverage(average.toFixed(1), count)
  ];
  await ctx.telegram.sendMessage(env.ADMIN_CHAT_ID!, lines.join('\n'), {
    parse_mode: 'HTML',
    ...feedbackReplyKeyboard(ctx.from!.id)
  });
}
