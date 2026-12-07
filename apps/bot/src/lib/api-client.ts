import type { ApiResponse, BotOpinionPayload, BotRatingPayload, BotRatingResult, BotUserUpsertPayload, InteractionInput } from '@bookquest/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const UPSERT_TIMEOUT_MS = 5000;
const INTERACTIONS_TIMEOUT_MS = 5000;
const REMOVE_TIMEOUT_MS = 5000;
const OPINION_TIMEOUT_MS = 5000;
const RATING_TIMEOUT_MS = 8000;

/**
 * The bot's only write path (spec, Approach A) — everything goes through
 * the existing Express API, never a direct database connection. Never throws:
 * recording the profile must not stop the user getting the "open the app"
 * button, and the Mini App's own sign-in records them again anyway.
 */
export async function upsertUser(profile: BotUserUpsertPayload): Promise<void> {
  try {
    const response = await fetch(`${env.API_BASE_URL}/bot/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Bot-Service-Token': env.BOT_SERVICE_TOKEN
      },
      body: JSON.stringify(profile),
      signal: AbortSignal.timeout(UPSERT_TIMEOUT_MS)
    });

    if (!response.ok) {
      logger.error(
        { status: response.status, telegramUserId: profile.telegramUserId },
        'Failed to upsert user from bot'
      );
    }
  } catch (error) {
    // Unreachable API, DNS failure, reset connection or the timeout.
    logger.error({ err: error, telegramUserId: profile.telegramUserId }, 'API unreachable from bot');
  }
}

/**
 * Turns Telegraf's `ctx.from` into the shape the API expects. Telegram makes
 * `last_name`, `username` and `language_code` all optional — `undefined`
 * would fail the shared schema's `.nullable()` fields, so every gap becomes
 * an explicit `null` here, once, rather than at every call site.
 */
export function toBotUserUpsertPayload(from: {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}): BotUserUpsertPayload {
  return {
    telegramUserId: String(from.id),
    firstName: from.first_name,
    lastName: from.last_name ?? null,
    username: from.username ?? null,
    photoUrl: null,
    languageCode: from.language_code ?? null
  };
}

/** Null when it wasn't saved, so the person can be asked to tap again. */
export async function submitRating(rating: BotRatingPayload): Promise<BotRatingResult | null> {
  try {
    const response = await fetch(`${env.API_BASE_URL}/bot/ratings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Bot-Service-Token': env.BOT_SERVICE_TOKEN
      },
      body: JSON.stringify(rating),
      signal: AbortSignal.timeout(RATING_TIMEOUT_MS)
    });
    const payload = (await response.json()) as ApiResponse<BotRatingResult>;
    if (payload.ok) return payload.data;
    logger.error({ status: response.status, telegramUserId: rating.telegramUserId }, 'Rating not saved');
  } catch (error) {
    logger.error({ err: error, telegramUserId: rating.telegramUserId }, 'API unreachable for rating');
  }
  return null;
}

/**
 * Never throws. 'drop' = the API refused the batch itself (4xx), so retrying
 * can't help. Logs counts and status only — never what people wrote.
 */
export async function postInteractions(
  items: InteractionInput[]
): Promise<'ok' | 'retry' | 'drop'> {
  try {
    const response = await fetch(`${env.API_BASE_URL}/bot/interactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Bot-Service-Token': env.BOT_SERVICE_TOKEN
      },
      body: JSON.stringify({ items }),
      signal: AbortSignal.timeout(INTERACTIONS_TIMEOUT_MS)
    });
    if (response.ok) return 'ok';
    logger.warn({ status: response.status, count: items.length }, 'Interaction batch not accepted');
    const refused = response.status >= 400 && response.status < 500 && response.status !== 429;
    return refused ? 'drop' : 'retry';
  } catch (error) {
    logger.warn({ err: error, count: items.length }, 'API unreachable for interaction batch');
    return 'retry';
  }
}

/** The new opinion's id, or null when it didn't reach the public chat. Never throws, never logs the text. */
export async function publishOpinion(opinion: BotOpinionPayload): Promise<string | null> {
  try {
    const response = await fetch(`${env.API_BASE_URL}/bot/opinions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Bot-Service-Token': env.BOT_SERVICE_TOKEN
      },
      body: JSON.stringify(opinion),
      signal: AbortSignal.timeout(OPINION_TIMEOUT_MS)
    });
    const payload = (await response.json()) as ApiResponse<{ id: string }>;
    if (payload.ok) return payload.data.id;
    logger.error({ status: response.status, telegramUserId: opinion.telegramUserId }, 'Opinion not published');
  } catch (error) {
    logger.error({ err: error, telegramUserId: opinion.telegramUserId }, 'API unreachable for an opinion');
  }
  return null;
}

/** Never throws. 'gone' = someone removed it first. */
export async function removeOpinion(id: string): Promise<'removed' | 'gone' | 'failed'> {
  try {
    const response = await fetch(`${env.API_BASE_URL}/bot/opinions/${id}`, {
      method: 'DELETE',
      headers: { 'X-Bot-Service-Token': env.BOT_SERVICE_TOKEN },
      signal: AbortSignal.timeout(REMOVE_TIMEOUT_MS)
    });
    if (response.ok) return 'removed';
    if (response.status === 404) return 'gone';
    logger.error({ status: response.status, opinionId: id }, 'Could not remove an opinion');
  } catch (error) {
    logger.error({ err: error, opinionId: id }, 'API unreachable for removing an opinion');
  }
  return 'failed';
}
