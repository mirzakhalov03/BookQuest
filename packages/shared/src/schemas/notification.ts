import { z } from 'zod';

export const NOTIFICATION_KINDS = ['broadcast', 'system'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** One row in a participant's Notifications feed. */
export const notificationSchema = z.object({
  id: z.string(),
  kind: z.enum(NOTIFICATION_KINDS),
  title: z.string(),
  body: z.string(),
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

/** One cap, read by the schema and the composer's counter. */
export const BROADCAST_MAX_LENGTH = 1000;

/** Inline buttons admin can attach under a broadcast's Telegram DM, shown in this order. */
export const BROADCAST_BUTTONS = ['openApp', 'feedback'] as const;
export type BroadcastButton = (typeof BROADCAST_BUTTONS)[number];

/** Labels as they appear in Telegram. One copy, so the bot, the API and the admin preview agree. */
export const BROADCAST_BUTTON_LABELS: Record<BroadcastButton, string> = {
  openApp: '📖 BookQuestni ochish',
  feedback: '💬 Savol va takliflar'
};

/** callback_data of the feedback button; the bot opens its feedback chat on it. */
export const FEEDBACK_OPEN_ACTION = 'feedback:open';

/** Who a broadcast goes to. "Registered" means the current quest; admins are never "unregistered". */
export const BROADCAST_AUDIENCES = ['everyone', 'registered', 'unregistered'] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];

/** What admin submits from the Broadcast screen. */
export const createBroadcastSchema = z.strictObject({
  message: z
    .string()
    .trim()
    .min(1, 'Say something.')
    .max(BROADCAST_MAX_LENGTH, `Keep it under ${BROADCAST_MAX_LENGTH} characters.`),
  // Deduped and put in canonical order, so the keyboard never depends on tap order.
  buttons: z
    .array(z.enum(BROADCAST_BUTTONS))
    .default([])
    .transform((picked) => BROADCAST_BUTTONS.filter((button) => picked.includes(button))),
  audience: z.enum(BROADCAST_AUDIENCES).default('everyone')
});

export type CreateBroadcastPayload = z.infer<typeof createBroadcastSchema>;

export const BROADCAST_STATUSES = ['sending', 'sent', 'interrupted'] as const;
export type BroadcastStatus = (typeof BROADCAST_STATUSES)[number];

/** One row in admin's sent-broadcast history. Its audience gets it in-app; `dmCount` of them also on Telegram. */
export const broadcastSchema = z.object({
  id: z.string(),
  message: z.string(),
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
