import type { BotRatingPayload, BotRatingResult } from '@bookquest/shared';
import { ParticipantModel } from '../models/participant.model.js';
import { RatingModel } from '../models/rating.model.js';
import { isDuplicateKeyError } from '../utils/mongo.js';
import { requireCurrentQuestDocument } from './quest.services.js';
import { upsertUserFromTelegramProfile } from './user.services.js';

/** The first rating counts; a later tap just gets it back. */
export async function recordRating({ score, ...profile }: BotRatingPayload): Promise<BotRatingResult> {
  const quest = await requireCurrentQuestDocument();
  const user = await upsertUserFromTelegramProfile(profile);
  const key = { quest: quest._id, telegramUserId: profile.telegramUserId };

  let isNew = true;
  try {
    await RatingModel.create({ ...key, user: user._id, score });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    isNew = false;
  }

  const [saved, participant, [stats]] = await Promise.all([
    RatingModel.findOne(key).lean(),
    ParticipantModel.findOne({ quest: quest._id, user: user._id }).select('number fullName').lean(),
    RatingModel.aggregate<{ average: number; count: number }>([
      { $match: { quest: quest._id } },
      { $group: { _id: null, average: { $avg: '$score' }, count: { $sum: 1 } } }
    ])
  ]);

  return {
    score: saved?.score ?? score,
    isNew,
    participant: participant && { number: participant.number, fullName: participant.fullName },
    average: stats?.average ?? score,
    count: stats?.count ?? 1
  };
}
