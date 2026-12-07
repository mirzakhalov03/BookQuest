import { z } from 'zod';
import { FORMAT_MAX_ENTITIES, formatEntitySchema, normalizeFormatted } from './formatted-text.js';

export const NOTIFICATION_KINDS = ['broadcast', 'system'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** One row in a participant's Notifications feed. */
export const notificationSchema = z.object({
  id: z.string(),
  kind: z.enum(NOTIFICATION_KINDS),
  title: z.string(),
  body: z.string(),
  entities: z.array(formatEntitySchema),
  photoUrl: z.string().nullable(),
  /** Telegram's `show_caption_above_media`: the text sits above the photo. */
  captionAbove: z.boolean(),
  readAt: z.string().nullable(),
  createdAt: z.string()
});

export type Notification = z.infer<typeof notificationSchema>;

/** The feed is capped; `unreadCount` covers everything, not just the returned page. */
export const NOTIFICATION_FEED_LIMIT = 50;

export interface NotificationFeed {
  items: Notification[];
  unreadCount: number;
}

/** One cap, read by the schema and the composer's counter. Under Telegram's 1,024 photo-caption limit, so any message can ride a photo. */
export const BROADCAST_MAX_LENGTH = 1000;

/** Inline buttons admin can attach under a broadcast's Telegram DM, shown in this order. */
export const BROADCAST_BUTTONS = ['rating', 'openApp', 'feedback'] as const;
export type BroadcastButton = (typeof BROADCAST_BUTTONS)[number];

/** Labels as they appear in Telegram. One copy, so the bot, the API and the admin preview agree. */
export const BROADCAST_BUTTON_LABELS: Record<BroadcastButton, string> = {
  rating: '⭐ Baholash',
  openApp: '📖 BookQuestni ochish',
  feedback: '💬 Savol va takliflar'
};

/** callback_data of the feedback button; the bot opens its feedback chat on it. */
export const FEEDBACK_OPEN_ACTION = 'feedback:open';

/** The stars people choose from: the `rating` button is this whole row. */
export const RATING_SCORES = [1, 3, 5, 8, 10] as const;
export const ratingLabel = (score: number): string => `${score} ⭐`;
/** callback_data of one star, and how the bot reads it back. */
export const ratingAction = (score: number): string => `rate:${score}`;
export const RATING_ACTION = /^rate:(\d+)$/;
/** Ready-made text for asking; Uzbek in every admin language, because readers get it as is. */
export const RATING_MESSAGE =
  '🎯 Loyihamizni baholab, o‘z fikringizni yozib qoldirishingiz mumkin. Quyidagi baholardan birini tanlang:';

/** Stars only work in Telegram, so a broadcast carrying them skips the in-app feed. */
export const isTelegramOnly = (buttons: readonly BroadcastButton[]): boolean => buttons.includes('rating');

/** Who a broadcast goes to. "Registered" means the current quest; admins are never "unregistered". */
export const BROADCAST_AUDIENCES = ['everyone', 'registered', 'unregistered'] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];

/** What admin submits from the Broadcast screen. */
export const createBroadcastSchema = z
  .strictObject({
    message: z.string(),
    entities: z.array(formatEntitySchema).max(FORMAT_MAX_ENTITIES, 'Too much formatting.').default([]),
    // One of our own uploads (POST /admin/covers); the API rejects anything else.
    photoUrl: z.url().nullable().default(null),
    captionAbove: z.boolean().default(false),
    // Deduped and put in canonical order, so the keyboard never depends on tap order.
    buttons: z
      .array(z.enum(BROADCAST_BUTTONS))
      .default([])
      .transform((picked) => BROADCAST_BUTTONS.filter((button) => picked.includes(button))),
    audience: z.enum(BROADCAST_AUDIENCES).default('everyone')
  })
  // Trimming shifts every range, so text and entities are normalised together.
  .transform(({ message, entities, ...rest }) => {
    const { text, entities: normalized } = normalizeFormatted(message, entities);
    return { ...rest, message: text, entities: normalized };
  })
  .superRefine(({ message }, ctx) => {
    if (message.length === 0) ctx.addIssue({ code: 'custom', path: ['message'], message: 'Say something.' });
    if (message.length > BROADCAST_MAX_LENGTH) {
      ctx.addIssue({ code: 'custom', path: ['message'], message: `Keep it under ${BROADCAST_MAX_LENGTH} characters.` });
    }
  });

export type CreateBroadcastInput = z.input<typeof createBroadcastSchema>;
export type CreateBroadcastPayload = z.infer<typeof createBroadcastSchema>;

export const BROADCAST_STATUSES = ['sending', 'sent', 'interrupted'] as const;
export type BroadcastStatus = (typeof BROADCAST_STATUSES)[number];

/** One row in admin's sent-broadcast history. Its audience gets it in-app; `dmCount` of them also on Telegram. */
export const broadcastSchema = z.object({
  id: z.string(),
  message: z.string(),
  entities: z.array(formatEntitySchema),
  photoUrl: z.string().nullable(),
  captionAbove: z.boolean(),
  buttons: z.array(z.enum(BROADCAST_BUTTONS)),
  audience: z.enum(BROADCAST_AUDIENCES),
  status: z.enum(BROADCAST_STATUSES),
  recipientCount: z.number().int().nonnegative(),
  dmCount: z.number().int().nonnegative(),
  sentCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  completedAt: z.string().nullable()
});

export type Broadcast = z.infer<typeof broadcastSchema>;

/** Who a broadcast would reach: everyone in-app, `telegram` of them by DM too. */
export interface AudienceReach {
  people: number;
  telegram: number;
}

export interface BroadcastList {
  items: Broadcast[];
  reach: Record<BroadcastAudience, AudienceReach>;
}
