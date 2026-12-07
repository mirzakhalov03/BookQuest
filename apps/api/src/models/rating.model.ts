import { RATING_SCORES } from '@bookquest/shared';
import { Schema, model } from 'mongoose';

/** One person's stars for one edition, given in Telegram. */
const ratingSchema = new Schema(
  {
    quest: { type: Schema.Types.ObjectId, ref: 'Quest', required: true },
    // The key, not `user`: merging two accounts can then never collide on it.
    telegramUserId: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    score: { type: Number, enum: [...RATING_SCORES] as number[], required: true }
  },
  { timestamps: true }
);

// Also what makes a double tap count once.
ratingSchema.index({ quest: 1, telegramUserId: 1 }, { unique: true });

export const RatingModel = model('Rating', ratingSchema);
