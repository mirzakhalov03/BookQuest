import { FORMAT_TYPES } from '@bookquest/shared';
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
