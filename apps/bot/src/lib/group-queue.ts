import { setTimeout as wait } from 'node:timers/promises';
import { TelegramError } from 'telegraf';

const MAX_TRIES = 10;

// One at a time: Telegram caps a bot at about 20 messages a minute per group, and a burst has to wait its turn.
let queue: Promise<unknown> = Promise.resolve();

/** Runs a post to the organizers' group in turn. Don't await it in a handler: a long wait would hold up everyone's updates. */
export function queueGroupPost(post: () => Promise<unknown>): Promise<void> {
  const turn = queue.then(() => sendWhenAllowed(post));
  queue = turn.catch(() => undefined);
  return turn;
}

async function sendWhenAllowed(post: () => Promise<unknown>): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await post();
      return;
    } catch (error) {
      const limited = error instanceof TelegramError && error.code === 429;
      if (!limited || attempt === MAX_TRIES) throw error;
      await wait((error.parameters?.retry_after ?? attempt) * 1000);
    }
  }
}
