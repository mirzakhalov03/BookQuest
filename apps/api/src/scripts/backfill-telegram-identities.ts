/**
 * One-off: rebuild Telegram name history from what's already stored, and give every
 * older registration its `registeredBy` snapshot. Live writes take over from here.
 * Additive and idempotent: only inserts identities and fills a field that's missing.
 *
 *   pnpm --filter @bookquest/api backfill:telegram-identities --dry-run   # counts only
 *   pnpm --filter @bookquest/api backfill:telegram-identities
 *
 * Production lives in the `bookquest` database on the same cluster as `.env`'s
 * default `test` — point MONGODB_URI at it explicitly for the real run.
 */
import mongoose, { type Types } from 'mongoose';
import { connectToDatabase, disconnectFromDatabase } from '../db/connect.js';
import { logger } from '../config/logger.js';
import { BotInteractionModel } from '../models/bot-interaction.model.js';
import { ParticipantModel } from '../models/participant.model.js';
import { TelegramIdentityModel } from '../models/telegram-identity.model.js';
import { UserModel } from '../models/user.model.js';
import { recordIdentities, type IdentitySighting } from '../services/telegram-identity.services.js';

const CHUNK = 500;

type NameTuple = { firstName: string; lastName: string | null; username: string | null };
type Group = NameTuple & { telegramUserId: string; user: Types.ObjectId | null; first: Date; last: Date };

const blankToNull = (field: string) => ({
  $let: { vars: { v: { $trim: { input: { $ifNull: [field, ''] } } } }, in: { $cond: [{ $eq: ['$$v', ''] }, null, '$$v'] } }
});

/** Every distinct name each account sent the bot under, with first and last time seen. */
function botNameGroups(): Promise<Group[]> {
  return BotInteractionModel.aggregate<Group>([
    { $match: { 'from.firstName': { $type: 'string' } } },
    {
      $group: {
        _id: {
          telegramUserId: '$telegramUserId',
          firstName: { $trim: { input: '$from.firstName' } },
          lastName: blankToNull('$from.lastName'),
          username: blankToNull('$from.username')
        },
        user: { $max: '$user' },
        first: { $min: '$sentAt' },
        last: { $max: '$sentAt' }
      }
    },
    { $replaceWith: { $mergeObjects: ['$_id', { user: '$user', first: '$first', last: '$last' }] } }
  ]).allowDiskUse(true);
}

async function writeInChunks(sightings: IdentitySighting[]): Promise<void> {
  for (let i = 0; i < sightings.length; i += CHUNK) {
    await recordIdentities(sightings.slice(i, i + CHUNK), 'backfill');
  }
}

/** The name the account showed closest to `at`: the last one seen before it, else the first after. */
function nameAt(groups: Group[], at: Date): NameTuple | null {
  const before = groups.filter((g) => g.first <= at).sort((a, b) => +b.last - +a.last)[0];
  const after = groups.filter((g) => g.first > at).sort((a, b) => +a.first - +b.first)[0];
  const pick = before ?? after;
  return pick ? { firstName: pick.firstName, lastName: pick.lastName, username: pick.username } : null;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  await connectToDatabase();
  const database = mongoose.connection.db?.databaseName ?? 'unknown';
  // The unique index is what makes upserts idempotent; it must exist before the first write.
  if (!dryRun) await TelegramIdentityModel.createIndexes();

  // 1. Identities: every name sent to the bot, plus each user's current profile.
  const groups = await botNameGroups();
  const users = await UserModel.find(
    { telegramUserId: { $type: 'string' } },
    'telegramUserId firstName lastName username phoneNumber lastSeenAt updatedAt'
  ).lean();

  const sightings: IdentitySighting[] = groups.flatMap((g) => [
    { ...g, seenAt: g.first },
    { ...g, seenAt: g.last }
  ]);
  for (const user of users) {
    sightings.push({ ...user, telegramUserId: user.telegramUserId!, user: user._id, seenAt: user.lastSeenAt ?? user.updatedAt });
  }

  // 2. Registrations without a snapshot: the name their account used at signup time.
  const userById = new Map(users.map((user) => [String(user._id), user]));
  const groupsByAccount = new Map<string, Group[]>();
  for (const g of groups) groupsByAccount.set(g.telegramUserId, [...(groupsByAccount.get(g.telegramUserId) ?? []), g]);

  const missing = await ParticipantModel.find({ registeredBy: { $exists: false } }, 'user createdAt').lean();
  const phoneOnly = await UserModel.find(
    { _id: { $in: missing.map((p) => p.user) }, telegramUserId: { $exists: false } },
    'firstName lastName phoneNumber'
  ).lean();
  const phoneOnlyById = new Map(phoneOnly.map((user) => [String(user._id), user]));

  const snapshots = missing.flatMap((participant) => {
    const telegramUser = userById.get(String(participant.user));
    const account = telegramUser ?? phoneOnlyById.get(String(participant.user));
    if (!account) return [];
    const fromHistory = telegramUser && nameAt(groupsByAccount.get(telegramUser.telegramUserId!) ?? [], participant.createdAt);
    const name = fromHistory ?? { firstName: account.firstName, lastName: account.lastName || null, username: telegramUser?.username ?? null };
    return [{
      updateOne: {
        // Re-checked on write: a live registration may have set it since we read.
        filter: { _id: participant._id, registeredBy: { $exists: false } },
        update: {
          $set: {
            registeredBy: {
              telegramUserId: telegramUser?.telegramUserId ?? null,
              ...name,
              phoneNumber: account.phoneNumber ?? null,
              backfilled: true
            }
          }
        }
      }
    }];
  });

  logger.info(
    {
      database,
      dryRun,
      accounts: new Set(sightings.map((s) => s.telegramUserId)).size,
      nameVariants: groups.length,
      registrationsToSnapshot: snapshots.length,
      registrationsSkipped: missing.length - snapshots.length
    },
    dryRun ? 'Dry run: nothing written' : 'Writing'
  );

  if (!dryRun) {
    await writeInChunks(sightings);
    for (let i = 0; i < snapshots.length; i += CHUNK) {
      await ParticipantModel.bulkWrite(snapshots.slice(i, i + CHUNK), { ordered: false });
    }
    logger.info({ identities: await TelegramIdentityModel.countDocuments() }, 'Backfill done');
  }
  await disconnectFromDatabase();
}

main().catch(async (error: unknown) => {
  logger.error({ err: error }, 'Identity backfill failed');
  await disconnectFromDatabase();
  process.exit(1);
});
