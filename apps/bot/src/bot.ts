import { Composer, Telegraf, type Context } from 'telegraf';
import { message } from 'telegraf/filters';
import { FEEDBACK_OPEN_ACTION, RATING_ACTION } from '@bookquest/shared';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { handleStart } from './handlers/start.js';
import { handleFallback } from './handlers/fallback.js';
import { handleAbout } from './handlers/about.js';
import { handleGuide } from './handlers/guide.js';
import {
  handleFeedbackClose,
  handleFeedbackMessage,
  handleFeedbackOpen,
  handleMoreOpinion
} from './handlers/feedback.js';
import { feedbackGroup } from './handlers/feedback-group.js';
import { handleRating } from './handlers/rating.js';
import { handleGroupAdded } from './handlers/group-added.js';
import { feedbackEnabled, GUIDE_ACTION, MORE_OPINION_ACTION } from './keyboards.js';
import { TEXTS } from './texts.js';
import { syncDefaultMenuButton } from './lib/menu-button.js';
import { recordInteractionMiddleware } from './middlewares/record-interaction.js';
import { flushInteractions } from './lib/interaction-recorder.js';

const SHUTDOWN_FLUSH_MS = 3000;

async function start(): Promise<void> {
  const bot = new Telegraf(env.TELEGRAM_BOT_TOKEN);

  // Clears the old bot's "/" command menu. Idempotent — safe on every boot.
  await bot.telegram.setMyCommands([]);

  await syncDefaultMenuButton(bot.telegram);

  // First: logging sees every update, matched or not.
  bot.use(recordInteractionMiddleware);

  // Registration order matters: specific handlers before the generic ones
  // below, or Telegraf would run both for the same message.
  const privateChat = new Composer<Context>();
  privateChat.start(handleStart);
  privateChat.hears(TEXTS.guideButton, handleGuide);
  privateChat.action(GUIDE_ACTION, handleGuide);
  privateChat.hears(TEXTS.aboutButton, handleAbout);
  privateChat.action(RATING_ACTION, handleRating);
  if (feedbackEnabled) {
    privateChat.hears(TEXTS.feedbackButton, handleFeedbackOpen);
    privateChat.action(FEEDBACK_OPEN_ACTION, handleFeedbackOpen);
    privateChat.action(MORE_OPINION_ACTION, handleMoreOpinion);
    privateChat.hears(TEXTS.feedbackExitButton, handleFeedbackClose);
    privateChat.on('message', handleFeedbackMessage);
  }
  privateChat.on(message('text'), handleFallback);

  // Groups get only the organizers' side; anything else there is ignored, never answered.
  bot.use(Composer.chatType('private', privateChat));
  if (feedbackEnabled) {
    bot.use(
      Composer.optional((ctx) => String(ctx.chat?.id) === env.ADMIN_CHAT_ID, feedbackGroup)
    );
  }
  bot.on('my_chat_member', handleGroupAdded);

  bot.catch((error, ctx) => {
    logger.error({ error, updateType: ctx.updateType }, 'Unhandled bot error');
  });

  // Before launch(): its promise only settles when polling stops, so code after it never runs while live.
  // Stop polling first so nothing is recorded after the last flush; bounded so a dead API can't hold the exit.
  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    bot.stop(signal);
    const deadline = new Promise((resolve) => setTimeout(resolve, SHUTDOWN_FLUSH_MS));
    void Promise.race([flushInteractions(), deadline]).finally(() => process.exit(0));
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  // Explicit: Telegram reuses the last caller's allowed_updates otherwise, which may lack my_chat_member.
  await bot.launch(
    { allowedUpdates: ['message', 'edited_message', 'callback_query', 'my_chat_member'] },
    () => logger.info('BookQuest bot listening (long polling)')
  );
}

start().catch((error: unknown) => {
  logger.error({ err: error }, 'Failed to start');
  process.exit(1);
});
