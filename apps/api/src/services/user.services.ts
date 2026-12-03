import bcrypt from 'bcrypt';
import type { UpdateProfilePayload } from '@bookquest/shared';
import { adminPhoneNumbers, adminTelegramIds } from '../config/env.js';
import { UserModel, type UserDocument } from '../models/user.model.js';
import type { TelegramProfile } from '../utils/telegram.js';
import { ApiError } from '../utils/api-error.js';
import { isDuplicateKeyError } from '../utils/mongo.js';
import { mergeUsers } from './account-merge.services.js';
import { syncTelegramContact } from './participant.services.js';
import { trackIdentities } from './telegram-identity.services.js';
import { logger } from '../config/logger.js';

const BCRYPT_COST = 12;

/**
 * The one place a Telegram profile becomes a `User` row. Both a real sign-in
 * (`auth.services.ts`, verified `initData`) and the bot's `/start` (verified
 * only by the service token — see `bot-service.middleware.ts`) call this, so
 * there is exactly one answer to "what does upserting a user mean" no matter
 * which side triggered it.
 */
export async function upsertUserFromTelegramProfile(
  profile: TelegramProfile
): Promise<UserDocument> {
  const user = await UserModel.findOneAndUpdate(
    { telegramUserId: profile.telegramUserId },
    {
      $set: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        username: profile.username,
        photoUrl: profile.photoUrl,
        languageCode: profile.languageCode,
        dmBlockedAt: null,
        lastSeenAt: new Date()
      }
    },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  );
  trackIdentities([{ ...profile, user: user._id, seenAt: new Date() }], 'profile');
  await keepContactCurrent(user);
  return user;
}

/** POST /auth/register. Throws 409 if the phone number is already in use. */
export async function createUserWithPhone(
  phoneNumber: string,
  password: string,
  firstName: string
): Promise<UserDocument> {
  const existing = await UserModel.findOne({ phoneNumber });
  if (existing) {
    throw ApiError.conflict('That phone number is already in use.', { reason: 'phone_in_use' });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  try {
    return await UserModel.create({ phoneNumber, passwordHash, firstName });
  } catch (error) {
    /* The findOne above is a courtesy; this is the guarantee. Two requests
       can both pass the check, and only the unique index decides which one
       wins — the loser gets the same message the check above would have
       given, not a raw driver error. */
    if (isDuplicateKeyError(error)) {
      throw ApiError.conflict('That phone number is already in use.', { reason: 'phone_in_use' });
    }
    throw error;
  }
}

/**
 * The single answer to "is this an organiser", read on every request so an
 * `.env` edit takes effect immediately. Phone admins must also have proven the
 * shared admin password, which is what a stored `role: 'admin'` records.
 */
type AdminCheckable = Pick<UserDocument, 'telegramUserId' | 'role' | 'phoneNumber'>;

export function isAdmin(user: AdminCheckable): boolean {
  if (user.telegramUserId && adminTelegramIds.has(user.telegramUserId)) return true;
  return user.role === 'admin' && !!user.phoneNumber && adminPhoneNumbers.has(user.phoneNumber);
}

/** An admin number signed in with the shared password: find or create its account, marked admin. */
export async function upsertAdminPhoneUser(phoneNumber: string, firstName: string): Promise<UserDocument> {
  return UserModel.findOneAndUpdate(
    { phoneNumber },
    { $set: { role: 'admin', lastSeenAt: new Date() }, $setOnInsert: { firstName } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  );
}

/**
 * For login. Explicit `+passwordHash` — the schema excludes it by default
 * (see the User model), so a normal query would return `undefined` and
 * every `bcrypt.compare` would fail even with the right password.
 */
export function findUserByPhone(phoneNumber: string): Promise<UserDocument | null> {
  return UserModel.findOne({ phoneNumber }).select('+passwordHash');
}

/**
 * Attaches a Telegram identity to an already-authenticated user. When that Telegram id
 * already has its own account, both identities are now proven, so the two merge and the
 * Telegram account survives — the caller must re-issue the session for the returned user.
 */
export async function linkTelegramToUser(
  user: UserDocument,
  profile: TelegramProfile
): Promise<UserDocument> {
  const claimedBy = await UserModel.findOne({ telegramUserId: profile.telegramUserId });
  if (claimedBy && claimedBy.id !== user.id) return mergeUsers(claimedBy, user);

  user.telegramUserId = profile.telegramUserId;
  user.username = profile.username;
  user.photoUrl = profile.photoUrl;
  user.languageCode = profile.languageCode;

  try {
    await user.save();
  } catch (error) {
    // Same race as createUserWithPhone: the findOne above is a courtesy,
    // the unique index is the guarantee.
    if (isDuplicateKeyError(error)) {
      throw ApiError.conflict('That Telegram account is already connected to a different user.', {
      reason: 'telegram_in_use'
    });
    }
    throw error;
  }

  await keepContactCurrent(user);
  return user;
}

/** PATCH /auth/me. Only the avatar is editable for now. */
export async function updateProfile(
  user: UserDocument,
  update: UpdateProfilePayload
): Promise<UserDocument> {
  // `set`: the inferred type drops null once the default is a function, but null (Initials) is valid.
  user.set('avatar', update.avatar);
  await user.save();
  return user;
}

/** Never blocks a sign-in: a stale handle is a cosmetic problem, a failed sign-in isn't. */
async function keepContactCurrent(user: UserDocument): Promise<void> {
  try {
    await syncTelegramContact(user._id, user.username);
  } catch (error) {
    logger.warn({ err: error, userId: user.id }, 'Could not sync Telegram contact');
  }
}
