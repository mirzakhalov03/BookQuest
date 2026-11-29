import type { FormatEntity } from '@bookquest/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

/** Telegram's reply_markup for inline buttons: rows of buttons. */
export interface InlineKeyboard {
  inline_keyboard: Array<Array<{ text: string } & ({ web_app: { url: string } } | { callback_data: string })>>;
}

/**
 * `blocked`: the user stopped the bot or deleted their account (403); retrying is pointless.
 * `fileId`: on a photo send, Telegram's id for the uploaded file — later sends can pass it instead of the bytes.
 */
export type SendOutcome =
  | { status: 'sent'; fileId?: string }
  | { status: 'rate-limited'; retryAfterMs: number }
  | { status: 'blocked' }
  | { status: 'failed' };

/** Bytes upload the file; a `fileId` from an earlier send reuses it without uploading again. */
export type TelegramPhoto = { fileId: string } | { bytes: Buffer; contentType: string; fileName: string };

interface SendOptions {
  /** Telegram's MessageEntity ranges; ignored when `html` is set (Telegram accepts one or the other). */
  entities?: readonly FormatEntity[];
  html?: boolean;
  replyMarkup?: InlineKeyboard;
}

/**
 * The API holds the bot token, so sending never needs apps/bot. Never throws:
 * one bad recipient must not stop the rest of a fan-out.
 */
export async function sendTelegramMessage(
  telegramUserId: string,
  text: string,
  options: SendOptions = {}
): Promise<SendOutcome> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegramUserId,
        text,
        ...(options.html ? { parse_mode: 'HTML', link_preview_options: { is_disabled: true } } : {}),
        ...(!options.html && options.entities?.length ? { entities: options.entities } : {}),
        ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {})
      }),
      // A hung connection would stall its worker; the timeout lands in the catch as one failed send.
      signal: AbortSignal.timeout(10_000)
    });

    return await outcomeOf(response, telegramUserId);
  } catch (error) {
    logger.warn({ telegramUserId, err: error }, 'Telegram send failed (network error)');
    return { status: 'failed' };
  }
}

/** Multipart sendPhoto. Same contract: never throws. */
export async function sendTelegramPhoto(
  telegramUserId: string,
  photo: TelegramPhoto,
  caption: string,
  options: Omit<SendOptions, 'html'> & { captionAbove?: boolean } = {}
): Promise<SendOutcome> {
  try {
    const form = new FormData();
    form.set('chat_id', telegramUserId);
    form.set('caption', caption);
    if ('fileId' in photo) form.set('photo', photo.fileId);
    else form.set('photo', new Blob([new Uint8Array(photo.bytes)], { type: photo.contentType }), photo.fileName);
    if (options.entities?.length) form.set('caption_entities', JSON.stringify(options.entities));
    if (options.captionAbove) form.set('show_caption_above_media', 'true');
    if (options.replyMarkup) form.set('reply_markup', JSON.stringify(options.replyMarkup));

    const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
      method: 'POST',
      body: form,
      // An upload takes longer than a text message.
      signal: AbortSignal.timeout(30_000)
    });
    const outcome = await outcomeOf(response, telegramUserId);
    return outcome.status === 'sent' ? { status: 'sent', fileId: await readPhotoFileId(response) } : outcome;
  } catch (error) {
    logger.warn({ telegramUserId, err: error }, 'Telegram photo send failed (network error)');
    return { status: 'failed' };
  }
}

// Telegram returns the photo in several sizes; the last is the original, the one worth resending.
async function readPhotoFileId(response: Response): Promise<string | undefined> {
  const body = (await response.json().catch(() => null)) as { result?: { photo?: Array<{ file_id: string }> } } | null;
  return body?.result?.photo?.at(-1)?.file_id;
}

async function outcomeOf(response: Response, telegramUserId: string): Promise<SendOutcome> {
  if (response.ok) return { status: 'sent' };
  logger.warn({ telegramUserId, status: response.status }, 'Telegram send failed');

  if (response.status === 403) return { status: 'blocked' };
  if (response.status === 429) return { status: 'rate-limited', retryAfterMs: await readRetryAfterMs(response) };
  return { status: 'failed' };
}

// Telegram puts it in the body (`parameters.retry_after`, seconds), not reliably in the header.
async function readRetryAfterMs(response: Response): Promise<number> {
  const body = (await response.json().catch(() => null)) as { parameters?: { retry_after?: number } } | null;
  const seconds = body?.parameters?.retry_after ?? Number(response.headers.get('retry-after'));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 1000;
}
