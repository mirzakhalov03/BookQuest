import { FORMAT_TYPES, type FormatEntity } from '@bookquest/shared';
import { Schema } from 'mongoose';

/** A styled range of a message (Telegram's MessageEntity shape). Shared by broadcasts and the notifications they fan into. */
export const formatEntitySchema = new Schema(
  {
    type: { type: String, enum: FORMAT_TYPES, required: true },
    offset: { type: Number, required: true, min: 0 },
    length: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

/**
 * A row's entities as plain DTO objects. `.lean()` skips schema defaults, so rows
 * saved before formatting existed come back without the field at all.
 */
export function entitiesOf(rows: ReadonlyArray<{ type: string; offset: number; length: number }> | undefined): FormatEntity[] {
  return (rows ?? []).map(({ type, offset, length }) => ({ type: type as FormatEntity['type'], offset, length }));
}
