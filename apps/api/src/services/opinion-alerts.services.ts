import { setTimeout as wait } from 'node:timers/promises';
import { opinionRemoveAction, type Opinion } from '@bookquest/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { UserDocument } from '../models/user.model.js';
import { escapeHtml } from '../utils/html.js';
import { sendTelegramMessage } from '../utils/telegram-send.js';

const MAX_TRIES = 10;

// One at a time: Telegram caps a bot at about 20 messages a minute per group, and a burst has to wait its turn.
let queue: Promise<void> = Promise.resolve();

/** Posts a new or edited message to the organizers' group with a remove button. Never throws, never delays the author. */
export function alertOpinion(opinion: Opinion, author: UserDocument): void {
  const chatId = env.ADMIN_CHAT_ID;
  if (!chatId) return;
  queue = queue.then(() => deliver(chatId, opinion, author));
}

async function deliver(chatId: string, opinion: Opinion, author: UserDocument): Promise<void> {
  const name = `<b>${escapeHtml(opinion.authorName ?? '')}</b>`;
  const text = [
    opinion.editedAt ? '✏️ <b>Fikr tahrirlandi</b>' : '💭 <b>Yangi fikr</b>',
    `👤 ${name}${author.username ? ` · @${escapeHtml(author.username)}` : ''}`,
    '',
    `<blockquote>${escapeHtml(opinion.body)}</blockquote>`
  ].join('\n');
  const replyMarkup = { inline_keyboard: [[{ text: '🗑 O‘chirish', callback_data: opinionRemoveAction(opinion.id) }]] };

  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const outcome = await sendTelegramMessage(chatId, text, { html: true, replyMarkup });
    if (outcome.status === 'sent') return;
    if (outcome.status === 'blocked') break;
    await wait(outcome.status === 'rate-limited' ? outcome.retryAfterMs : attempt * 1000);
  }
  logger.warn({ opinionId: opinion.id }, 'Opinion alert not sent');
}
