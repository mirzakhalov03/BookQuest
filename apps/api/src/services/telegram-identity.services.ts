import type { Types } from 'mongoose';
import { logger } from '../config/logger.js';
import { TelegramIdentityModel, type IDENTITY_SOURCES } from '../models/telegram-identity.model.js';
import { isOnlyDuplicateKeyErrors } from '../utils/mongo.js';

export type IdentitySource = (typeof IDENTITY_SOURCES)[number];

export interface IdentitySighting {
  telegramUserId: string;
  user?: Types.ObjectId | null;
  firstName: string;
  lastName?: string | null;
  username?: string | null;
  seenAt: Date;
}

const orNull = (value: string | null | undefined) => value?.trim() || null;

/**
 * Upserts each sighting into the identity history. $min/$max keep first/last seen
 * right whatever order sightings arrive in, so live writes and the backfill can overlap.
 */
export async function recordIdentities(sightings: IdentitySighting[], source: IdentitySource): Promise<void> {
  if (sightings.length === 0) return;
  const ops = sightings.map((sighting) => ({
    updateOne: {
      filter: {
        telegramUserId: sighting.telegramUserId,
        firstName: sighting.firstName.trim(),
        lastName: orNull(sighting.lastName),
        username: orNull(sighting.username)
      },
      update: {
        $min: { firstSeenAt: sighting.seenAt },
        $max: { lastSeenAt: sighting.seenAt },
        $addToSet: { sources: source },
        ...(sighting.user ? { $set: { user: sighting.user } } : {})
      },
      upsert: true
    }
  }));
  try {
    await TelegramIdentityModel.bulkWrite(ops, { ordered: false });
  } catch (error) {
    // Two concurrent first sightings race on the unique index; the winner's row is the same identity.
    if (!isOnlyDuplicateKeyErrors(error)) throw error;
  }
}

/** Fire-and-forget: history is a side record and must never fail the request that saw it. */
export function trackIdentities(sightings: IdentitySighting[], source: IdentitySource): void {
  recordIdentities(sightings, source).catch((error: unknown) => {
    logger.warn({ err: error, count: sightings.length, source }, 'Could not record Telegram identities');
  });
}
