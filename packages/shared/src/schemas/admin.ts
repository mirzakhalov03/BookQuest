import { z } from 'zod';
import type { QuestPhase } from '../constants/quest.js';
import { QUIZ_DISTRIBUTIONS } from '../constants/quiz.js';
import { contactSchema } from './participant.js';
import { bookGuidesSchema, bookResourceSchema, bookSchema, questSchema } from './quest.js';
import { quizConfigInputSchema } from './quiz.js';

/**
 * Admin-editable content. `edition`, `year` and `participantCount` are absent
 * on purpose and the object is strict, so sending one is a loud 400 rather
 * than a silently ignored key: edition and year are identity, and the count is
 * owned by the registration path.
 */
const bookFields = {
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().min(1).max(200),
  pages: z.number().int().positive().max(20_000),
  coverUrl: z.string().url().nullable(),
  description: z.string().trim().max(4000).nullable(),
  resources: z.array(bookResourceSchema).max(12),
  guides: bookGuidesSchema
};

const prizeText = z.string().trim().max(200).nullable();

/** The two uploaded certificate artworks (our own upload URLs); null = the built-in placeholder art. */
export const certificateDesignsSchema = z.object({
  winner: z.string().url().nullable(),
  participant: z.string().url().nullable()
});

export type CertificateDesigns = z.infer<typeof certificateDesignsSchema>;

const prizeFields = {
  first: prizeText,
  second: prizeText,
  third: prizeText,
  fourth: prizeText,
  fifth: prizeText,
  photoUrl: z.string().url().nullable()
};

const questDateFields = {
  opensAt: z.coerce.date(),
  readingDeadline: z.coerce.date(),
  quizOpensAt: z.coerce.date(),
  quizClosesAt: z.coerce.date(),
  resultsAt: z.coerce.date()
};

export const updateQuestSchema = z
  .strictObject({
    book: z.strictObject(bookFields).partial().optional(),
    prizes: z.strictObject(prizeFields).partial().optional(),
    bookRevealed: z.boolean(),
    certificateDesigns: certificateDesignsSchema.partial(),
    ...questDateFields,
    quizConfig: quizConfigInputSchema.nullable()
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Nothing to update.'
  });

export type UpdateQuestPayload = z.infer<typeof updateQuestSchema>;

export const createQuestSchema = z.strictObject({
  edition: z.number().int().positive().max(1000),
  year: z.number().int().min(2000).max(2200),
  book: z.strictObject({
    ...bookFields,
    coverUrl: bookFields.coverUrl.default(null),
    description: bookFields.description.default(null),
    resources: bookFields.resources.default([]),
    guides: bookFields.guides.default({ ebook: null, movie: null, audio: null, offline: null })
  }),
  prizes: z.strictObject(prizeFields).partial().optional(),
  // Launches are announcements, so a new edition starts with the book hidden.
  bookRevealed: z.boolean().default(false),
  ...questDateFields,
  /** Swap the current edition in the same transaction, so "created but not live" can't happen. */
  makeCurrent: z.boolean().default(false)
});

export type CreateQuestPayload = z.infer<typeof createQuestSchema>;

/** The quest as the admin editor reads it: the public DTO plus the quiz setup, never the seed. The book is always present. */
export const adminQuestSchema = questSchema.extend({
  book: bookSchema,
  certificateDesigns: certificateDesignsSchema,
  quizConfig: z
    .object({
      distribution: z.enum(QUIZ_DISTRIBUTIONS),
      quizIds: z.array(z.string()),
      groupLabels: z.array(z.string())
    })
    .nullable()
});

export type AdminQuest = z.infer<typeof adminQuestSchema>;

/** Someone who started the bot or opened the app but hasn't registered for the current quest. */
export const unregisteredUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Their @handle or phone; null when Telegram gave us neither. */
  contact: contactSchema.nullable(),
  startedAt: z.string(),
  lastSeenAt: z.string().nullable(),
  /** Blocked the bot, so a broadcast can't DM them. */
  dmBlocked: z.boolean()
});

export type UnregisteredUser = z.infer<typeof unregisteredUserSchema>;

/** What the admin dashboard reads. */
export interface AdminStats {
  participants: number;
  registeredToday: number;
  quizSubmitted: number;
  quizInProgress: number;
  phase: QuestPhase;
}
