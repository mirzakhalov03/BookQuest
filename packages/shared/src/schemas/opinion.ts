import { z } from 'zod';
import { AVATARS } from '../constants/avatar.js';
import type { CursorPage } from '../api.js';

/** One cap, read by the schema and the composer. */
export const OPINION_MAX_LENGTH = 1000;

/** One message in the public opinions chat. */
export const opinionSchema = z.object({
  id: z.string(),
  body: z.string(),
  /** Organisers only, like the mascot: to everyone else the chat is anonymous. */
  authorName: z.string().nullable(),
  authorAvatar: z.enum(AVATARS).nullable(),
  /** The viewer wrote it, so they can edit it. */
  isMine: z.boolean(),
  /** Organisers only: authors edit, they don't delete. */
  canDelete: z.boolean(),
  createdAt: z.string(),
  editedAt: z.string().nullable()
});

export type Opinion = z.infer<typeof opinionSchema>;
export interface OpinionPage extends CursorPage<Opinion> {
  total: number;
}

/** Writing a message, or rewriting it. */
export const writeOpinionSchema = z.strictObject({
  body: z
    .string()
    .trim()
    .min(1, 'Write something first.')
    .max(OPINION_MAX_LENGTH, `Keep it under ${OPINION_MAX_LENGTH} characters.`)
});

export type WriteOpinionPayload = z.infer<typeof writeOpinionSchema>;

/** callback_data of the remove button the API puts under each alert, and how the bot recognises it. */
export const opinionRemoveAction = (id: string): string => `opinion:rm:${id}`;
export const OPINION_REMOVE_PATTERN = /^opinion:rm:([a-f\d]{24})$/;
