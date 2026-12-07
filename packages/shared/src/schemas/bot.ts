import { z } from 'zod';
import { RATING_SCORES } from './notification.js';

/**
 * What the bot sends when it records someone on /start. Deliberately
 * narrower than a full Telegram profile: a chat command's `ctx.from` never
 * carries a photo, so `photoUrl` is always null here — it is filled in
 * later, whenever this person actually opens the Mini App and signs in for
 * real.
 */
export const botUserUpsertSchema = z.object({
  telegramUserId: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().nullable(),
  username: z.string().nullable(),
  photoUrl: z.string().nullable(),
  languageCode: z.string().nullable()
});

export type BotUserUpsertPayload = z.infer<typeof botUserUpsertSchema>;

/** A tapped star. The profile rides along, so someone the API has never met can still rate. */
export const botRatingSchema = botUserUpsertSchema.extend({
  score: z.number().refine((score) => (RATING_SCORES as readonly number[]).includes(score), 'Not one of the stars.')
});

export type BotRatingPayload = z.infer<typeof botRatingSchema>;

export interface BotRatingResult {
  /** What's on record: the first rating, whatever was tapped now. */
  score: number;
  isNew: boolean;
  participant: { number: number; fullName: string } | null;
  average: number;
  count: number;
}

/** An opinion written to the bot, for the public chat. Telegram's own length cap, so nothing people send is cut. */
export const botOpinionSchema = botUserUpsertSchema.extend({ body: z.string().trim().min(1).max(4096) });

export type BotOpinionPayload = z.infer<typeof botOpinionSchema>;
