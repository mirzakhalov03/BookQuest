import { Schema, model, type InferSchemaType } from 'mongoose';

export const IDENTITY_SOURCES = ['profile', 'bot', 'backfill'] as const;

/**
 * One row per name + handle a Telegram account has shown us. Append-only history,
 * read by nothing on a request path: a name change becomes a new row, never an edit.
 */
const telegramIdentitySchema = new Schema(
  {
    telegramUserId: { type: String, required: true },
    // Null until the account has a User row; filled on a later sighting.
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    firstName: { type: String, required: true },
    // Normalised to null when empty, so '' (Mini App) and missing (bot) are one identity.
    lastName: { type: String, default: null },
    username: { type: String, default: null },
    firstSeenAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    sources: { type: [{ type: String, enum: IDENTITY_SOURCES }], default: [] }
  },
  { timestamps: true, collection: 'telegram_identities' }
);

// The identity itself; makes every sighting an idempotent upsert.
telegramIdentitySchema.index(
  { telegramUserId: 1, firstName: 1, lastName: 1, username: 1 },
  { unique: true }
);
// Lookups by handle, and "who is behind this @contact".
telegramIdentitySchema.index({ username: 1 });

export type TelegramIdentityAttributes = InferSchemaType<typeof telegramIdentitySchema>;
export const TelegramIdentityModel = model('TelegramIdentity', telegramIdentitySchema);
