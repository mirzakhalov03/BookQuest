import type { Opinion, OpinionPage, SessionUser } from '@bookquest/shared';
import { objectId } from './fixtures';

// In memory: a reload starts the chat over.
let items: Opinion[] = [
  ['Namuna Ishtirokchi', 'owl', 'Namuna fikr: savollar qiziqarli edi, keyingi mavsumni kutaman!', 4],
  ['Namuna Ishtirokchi', 'owl', 'Namuna fikr: tashkilotchilarga rahmat ✨', 5],
  ['Misol Kitobxon', 'honey-bear', 'Namuna fikr: kitobni oilamiz bilan birga o‘qidik, hammamizga juda yoqdi.', 12],
  ['Sinov Foydalanuvchi', 'cat', 'Namuna fikr: kitob uchun rahmat. Test vaqti biroz ko‘proq bo‘lsa yaxshi bo‘lardi.', 38]
].map(([authorName, authorAvatar, body, minutes]) => ({
  id: objectId(`opinion:${minutes}`),
  body,
  authorName,
  authorAvatar,
  isMine: false,
  canDelete: false,
  createdAt: new Date(Date.now() - Number(minutes) * 60_000).toISOString(),
  editedAt: null
})) as Opinion[];

// As the API does: who wrote it is for organisers only.
const anonymous = (item: Opinion): Opinion => (item.canDelete ? item : { ...item, authorName: null, authorAvatar: null });

export const listOpinions = (): OpinionPage => ({ items: items.map(anonymous), nextCursor: null, total: items.length });

export function createOpinion(user: SessionUser, body: string): Opinion {
  const opinion: Opinion = {
    id: objectId(`opinion:new:${Date.now()}`),
    body,
    authorName: user.participant?.fullName ?? user.firstName,
    authorAvatar: user.avatar,
    isMine: true,
    canDelete: user.role === 'admin',
    createdAt: new Date().toISOString(),
    editedAt: null
  };
  items = [opinion, ...items];
  return opinion;
}

export function editOpinion(id: string, body: string): Opinion | null {
  items = items.map((item) =>
    item.id === id && item.isMine && item.body !== body ? { ...item, body, editedAt: new Date().toISOString() } : item
  );
  return items.find((item) => item.id === id && item.isMine) ?? null;
}

export function deleteOpinion(id: string): void {
  items = items.filter((item) => item.id !== id);
}
