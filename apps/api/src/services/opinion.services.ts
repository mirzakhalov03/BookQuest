import { isAvatarId, type BotOpinionPayload, type WriteOpinionPayload, type Opinion, type OpinionPage } from '@bookquest/shared';
import { OpinionModel, type OpinionRow } from '../models/opinion.model.js';
import { ParticipantModel } from '../models/participant.model.js';
import { UserModel, type UserDocument } from '../models/user.model.js';
import { ApiError } from '../utils/api-error.js';
import { alertOpinion } from './opinion-alerts.services.js';
import { isAdmin, upsertUserFromTelegramProfile } from './user.services.js';

const PAGE_SIZE = 30;

/** Newest first. Public, but only organisers are told who wrote what. */
export async function listOpinions(viewer: UserDocument | null, cursor?: string): Promise<OpinionPage> {
  const [rows, total] = await Promise.all([
    OpinionModel.find(cursor ? { _id: { $lt: cursor } } : {})
      .sort({ _id: -1 })
      .limit(PAGE_SIZE + 1)
      .lean<OpinionRow[]>(),
    OpinionModel.estimatedDocumentCount()
  ]);
  const page = rows.slice(0, PAGE_SIZE);

  return {
    items: await toDtos(page, viewer),
    nextCursor: rows.length > PAGE_SIZE ? String(page.at(-1)!._id) : null,
    total
  };
}

export async function createOpinion(author: UserDocument, { body }: WriteOpinionPayload): Promise<Opinion> {
  const created = await OpinionModel.create({ user: author._id, body });
  return announced(created.toObject<OpinionRow>(), author);
}

/** No alert: the bot posts it to the group itself, with the stars and a reply button. */
export async function createOpinionFromTelegram({ body, ...profile }: BotOpinionPayload): Promise<{ id: string }> {
  const author = await upsertUserFromTelegramProfile(profile);
  const { id } = await OpinionModel.create({ user: author._id, body });
  return { id };
}

/** Scoped to the author in the query, so someone else's message reads the same as a missing one. */
export async function editOpinion(author: UserDocument, id: string, { body }: WriteOpinionPayload): Promise<Opinion> {
  const message = await OpinionModel.findOne({ _id: id, user: author._id });
  if (!message) throw ApiError.notFound('That message is gone.');
  if (message.body === body) return (await toDtos([message.toObject<OpinionRow>()], author))[0]!;

  message.set({ body, editedAt: new Date() });
  await message.save();
  // Edits too, or a harmless message could be swapped for another unseen.
  return announced(message.toObject<OpinionRow>(), author);
}

/** Callers check the permission: an organiser's session, or the bot acting for their group. */
export async function deleteOpinion(id: string): Promise<void> {
  const { deletedCount } = await OpinionModel.deleteOne({ _id: id });
  if (deletedCount === 0) throw ApiError.notFound('That message is already gone.');
}

async function announced(row: OpinionRow, author: UserDocument): Promise<Opinion> {
  const [named] = await toDtos([row], author, true);
  alertOpinion(named!, author);
  return (await toDtos([row], author))[0]!;
}

/** `withAuthors` overrides the viewer only for the organisers' group alert. */
async function toDtos(
  rows: OpinionRow[],
  viewer: UserDocument | null,
  withAuthors = viewer !== null && isAdmin(viewer)
): Promise<Opinion[]> {
  const userIds = rows.map((row) => row.user);
  const [users, participants] = await Promise.all([
    UserModel.find({ _id: { $in: userIds } }).select('firstName lastName avatar').lean(),
    // Oldest first, so the latest registration's name wins below.
    ParticipantModel.find({ user: { $in: userIds } }).sort({ _id: 1 }).select('user fullName').lean()
  ]);
  const userById = new Map(users.map((user) => [String(user._id), user]));
  const fullNameByUser = new Map(participants.map((row) => [String(row.user), row.fullName]));
  const viewerIsAdmin = viewer !== null && isAdmin(viewer);

  return rows.flatMap((row) => {
    const userId = String(row.user);
    const user = userById.get(userId);
    if (!user) return [];
    return {
      id: String(row._id),
      body: row.body,
      authorName: withAuthors
        ? (fullNameByUser.get(userId) ?? [user.firstName, user.lastName].filter(Boolean).join(' '))
        : null,
      // The winners' mascots are on the podium, so a mascot would give them away.
      authorAvatar: withAuthors && isAvatarId(user.avatar) ? user.avatar : null,
      isMine: viewer?.id === userId,
      canDelete: viewerIsAdmin,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null
    };
  });
}
