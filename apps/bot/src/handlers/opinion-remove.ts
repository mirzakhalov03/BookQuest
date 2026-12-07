import type { Context, NarrowedContext } from 'telegraf';
import type { CallbackQuery, Update } from 'telegraf/types';
import { logger } from '../config/logger.js';
import { removeOpinion } from '../lib/api-client.js';
import { TEXTS } from '../texts.js';

type RemoveContext = NarrowedContext<Context & { match: RegExpExecArray }, Update.CallbackQueryUpdate<CallbackQuery>>;

/** The remove button under each opinion in the organizers' group. One tap takes it out of the app. */
export async function handleOpinionRemove(ctx: RemoveContext): Promise<void> {
  const outcome = await removeOpinion(ctx.match[1]!);
  if (outcome === 'failed') {
    await ctx.answerCbQuery(TEXTS.opinionRemoveFailed, { show_alert: true });
    return;
  }
  // Telegram refuses answers to old taps; the post below still has to be marked.
  await ctx
    .answerCbQuery(outcome === 'removed' ? TEXTS.opinionRemoved : TEXTS.opinionAlreadyRemoved)
    .catch((error: unknown) => logger.warn({ err: error }, 'Could not answer a remove tap'));

  // Records who did it and drops the button, so nobody acts on it twice.
  const post = ctx.callbackQuery.message;
  if (!post || !('text' in post)) return;
  const by = [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' ');
  const note = outcome === 'removed' ? TEXTS.opinionRemovedBy(by) : TEXTS.opinionAlreadyRemoved;
  try {
    // Appended at the end, so the original entities still line up.
    await ctx.editMessageText(`${post.text}\n\n${note}`, { entities: post.entities });
  } catch (error) {
    logger.warn({ err: error }, 'Could not mark an opinion as removed');
  }
}
