import type { Types } from 'mongoose';
import {
  BROADCAST_AUDIENCES,
  BROADCAST_BUTTON_LABELS,
  FEEDBACK_OPEN_ACTION,
  RATING_SCORES,
  isTelegramOnly,
  ratingAction,
  ratingLabel,
  type Broadcast,
  type BroadcastAudience,
  type BroadcastButton,
  type BroadcastList,
  type BroadcastStatus,
  type CreateBroadcastPayload,
  type FormatEntity
} from '@bookquest/shared';
import { entitiesOf } from '../models/format-entity.schema.js';
import { UserModel } from '../models/user.model.js';
import { BroadcastModel, type BroadcastAttributes, type BroadcastDocument } from '../models/broadcast.model.js';
import { NotificationModel } from '../models/notification.model.js';
import {
  sendTelegramMessage,
  sendTelegramPhoto,
  type InlineKeyboard,
  type SendOutcome,
  type TelegramPhoto
} from '../utils/telegram-send.js';
import { ApiError } from '../utils/api-error.js';
import { createRateGate } from '../utils/rate-gate.js';
import { logger } from '../config/logger.js';
import { webAppUrl } from '../config/env.js';
import { audienceFilters } from './audience.services.js';
import { coverIdFromUrl, readCover, toPublicCoverUrl, toStoredCoverUrl } from './cover.services.js';
import type { UserDocument } from '../models/user.model.js';

const HISTORY_LIMIT = 20;
/** Progress is written every N sends — often enough for a live bar, rare enough not to double the writes. */
const PROGRESS_EVERY = 25;
/** In flight at once: hides Telegram's per-request latency. */
const CONCURRENCY = 10;
/** Under Telegram's ~30 msg/s bot-wide limit, with headroom. */
const MAX_PER_SECOND = 25;

/** Who can be DMed: Telegram linked and not known to have blocked the bot. */
const DM_REACHABLE = { telegramUserId: { $type: 'string' as const }, dmBlockedAt: null };

const BUTTON_ROWS: Record<BroadcastButton, InlineKeyboard['inline_keyboard'][number]> = {
  rating: RATING_SCORES.map((score) => ({ text: ratingLabel(score), callback_data: ratingAction(score) })),
  openApp: [{ text: BROADCAST_BUTTON_LABELS.openApp, web_app: { url: webAppUrl } }],
  feedback: [{ text: BROADCAST_BUTTON_LABELS.feedback, callback_data: FEEDBACK_OPEN_ACTION }]
};

// One per row: full-width buttons read as actions, not as a toolbar. The stars share theirs.
function keyboardFor(buttons: BroadcastButton[]): InlineKeyboard | undefined {
  if (buttons.length === 0) return undefined;
  return { inline_keyboard: buttons.map((button) => BUTTON_ROWS[button]) };
}

/** One broadcast as Telegram gets it. `photo` turns into a file id after the first upload. */
interface Post {
  text: string;
  entities: FormatEntity[];
  photo: TelegramPhoto | null;
  captionAbove: boolean;
  replyMarkup?: InlineKeyboard;
}

/** The photo must be one of our own uploads: we send its bytes, never a URL Telegram would have to fetch. */
async function loadPhoto(photoUrl: string): Promise<TelegramPhoto> {
  const id = coverIdFromUrl(photoUrl);
  const missing = ApiError.badRequest('Upload the photo again.', { photoUrl: 'Upload the photo again.' }, 'photo_missing');
  if (!id) throw missing;
  const cover = await readCover(id).catch(() => {
    throw missing;
  });
  return { ...cover, fileName: `${id}.${cover.contentType.split('/')[1] ?? 'jpg'}` };
}

/**
 * Writes the record and every in-app notification, then answers. DMs go out
 * after the response — at 1,000+ users they take minutes, longer than any
 * proxy will hold a request. The API is a long-running process, so the loop
 * outlives the request; `GET /admin/broadcasts` reports its progress.
 */
export async function sendBroadcast(
  { message, entities, photoUrl, captionAbove, buttons, audience }: CreateBroadcastPayload,
  createdBy: UserDocument | null
): Promise<Broadcast> {
  // Read before anything is written, so a bad photo fails the request instead of half a broadcast.
  const photo = photoUrl ? await loadPhoto(photoUrl) : null;
  const storedPhotoUrl = toStoredCoverUrl(photoUrl);
  // Without a photo there's nothing for the caption to sit above.
  const above = photo !== null && captionAbove;

  const filter = (await audienceFilters())[audience];
  const telegramOnly = isTelegramOnly(buttons);
  const recipients = await UserModel.find(telegramOnly ? { $and: [filter, DM_REACHABLE] } : filter, { _id: 1, telegramUserId: 1, dmBlockedAt: 1 }).lean();
  const dmTargets = recipients.flatMap((recipient) =>
    recipient.telegramUserId && !recipient.dmBlockedAt ? [recipient.telegramUserId] : []
  );

  const broadcast = await BroadcastModel.create({
    message,
    entities,
    photoUrl: storedPhotoUrl,
    captionAbove: above,
    buttons,
    audience,
    createdBy: createdBy?._id ?? null,
    status: 'sending',
    recipientCount: recipients.length,
    dmCount: dmTargets.length
  });

  // Every Notification row exists before any DM is attempted: the in-app feed is all-or-nothing.
  if (recipients.length > 0 && !telegramOnly) {
    await NotificationModel.insertMany(
      recipients.map((recipient) => ({
        user: recipient._id,
        kind: 'broadcast' as const,
        title: 'BookQuest',
        body: message,
        entities,
        photoUrl: storedPhotoUrl,
        captionAbove: above,
        broadcast: broadcast._id
      }))
    );
  }

  const post: Post = { text: message, entities, photo, captionAbove: above, replyMarkup: keyboardFor(buttons) };
  // deliver() handles its own errors; this keeps any slip from becoming an unhandled rejection, which kills Node.
  void deliver(broadcast._id, dmTargets, post).catch(() => undefined);
  return toBroadcastDto(broadcast);
}

function sendPost(target: string, post: Post): Promise<SendOutcome> {
  const { text, entities, photo, captionAbove, replyMarkup } = post;
  return photo
    ? sendTelegramPhoto(target, photo, text, { entities, captionAbove, replyMarkup })
    : sendTelegramMessage(target, text, { entities, replyMarkup });
}

async function deliver(broadcastId: Types.ObjectId, targets: string[], post: Post): Promise<void> {
  const gate = createRateGate(MAX_PER_SECOND);
  const blocked: string[] = [];
  let sentCount = 0;
  let failedCount = 0;
  let next = 0;

  async function sendOne(target: string): Promise<void> {
    await gate.wait();
    let outcome = await sendPost(target, post);
    if (outcome.status === 'rate-limited') {
      // Retried once; the pause holds back every worker, not just this one.
      gate.pause(outcome.retryAfterMs);
      await gate.wait();
      outcome = await sendPost(target, post);
    }

    // From here on every send reuses Telegram's copy instead of uploading the photo again.
    if (outcome.status === 'sent' && outcome.fileId) post.photo = { fileId: outcome.fileId };

    if (outcome.status === 'sent') sentCount += 1;
    else failedCount += 1;
    if (outcome.status === 'blocked') blocked.push(target);

    if ((sentCount + failedCount) % PROGRESS_EVERY === 0) {
      await BroadcastModel.updateOne({ _id: broadcastId }, { $set: { sentCount, failedCount } });
    }
  }

  const needsUpload = () => post.photo !== null && !('fileId' in post.photo);

  // Each worker pulls the next index; JS is single-threaded, so `next++` can't hand one target out twice.
  async function worker(): Promise<void> {
    while (next < targets.length) await sendOne(targets[next++]!);
  }

  let status: BroadcastStatus = 'sent';
  try {
    // One at a time until Telegram has the photo, so it's uploaded once rather than once per worker.
    while (needsUpload() && next < targets.length) await sendOne(targets[next++]!);
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length - next) }, worker));
  } catch (error) {
    logger.error({ err: error, broadcastId }, 'Broadcast delivery stopped');
    status = 'interrupted';
  }

  await Promise.all([
    BroadcastModel.updateOne(
      { _id: broadcastId },
      { $set: { sentCount, failedCount, status, completedAt: new Date() } }
    ),
    blocked.length > 0 &&
      UserModel.updateMany({ telegramUserId: { $in: blocked } }, { $set: { dmBlockedAt: new Date() } })
  ]).catch((error: unknown) => logger.error({ err: error, broadcastId }, 'Could not record broadcast outcome'));
}

export async function listBroadcasts(): Promise<BroadcastList> {
  const [items, filters] = await Promise.all([
    BroadcastModel.find().sort({ createdAt: -1 }).limit(HISTORY_LIMIT).lean<BroadcastRow[]>(),
    audienceFilters()
  ]);
  const counts = await Promise.all(
    BROADCAST_AUDIENCES.map(async (audience) => {
      const [people, telegram] = await Promise.all([
        UserModel.countDocuments(filters[audience]),
        UserModel.countDocuments({ $and: [filters[audience], DM_REACHABLE] })
      ]);
      return [audience, { people, telegram }] as const;
    })
  );
  return { items: items.map(toBroadcastDto), reach: Object.fromEntries(counts) as BroadcastList['reach'] };
}

/**
 * A restart kills any delivery loop mid-way; without this its row would say
 * "sending" forever and the admin screen would poll forever. Assumes one API
 * instance — with several, a booting one would mark another's live send.
 */
export async function markInterruptedBroadcasts(): Promise<number> {
  const result = await BroadcastModel.updateMany(
    { status: 'sending' },
    { $set: { status: 'interrupted', completedAt: new Date() } }
  );
  return result.modifiedCount;
}

type BroadcastRow = BroadcastAttributes & { _id: Types.ObjectId; createdAt: Date };

function toBroadcastDto(broadcast: BroadcastRow | BroadcastDocument): Broadcast {
  return {
    id: String(broadcast._id),
    message: broadcast.message,
    entities: entitiesOf(broadcast.entities),
    // `?? ` throughout: lean rows from before photos existed lack these fields.
    photoUrl: toPublicCoverUrl(broadcast.photoUrl ?? null),
    captionAbove: broadcast.captionAbove ?? false,
    buttons: broadcast.buttons as BroadcastButton[],
    audience: broadcast.audience as BroadcastAudience,
    status: broadcast.status as BroadcastStatus,
    recipientCount: broadcast.recipientCount,
    dmCount: broadcast.dmCount,
    sentCount: broadcast.sentCount,
    failedCount: broadcast.failedCount,
    createdAt: broadcast.createdAt.toISOString(),
    completedAt: broadcast.completedAt?.toISOString() ?? null
  };
}
