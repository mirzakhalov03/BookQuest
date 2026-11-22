import type { notifications as En } from '../en/notifications';

export const notifications: typeof En = {
  title: 'Bildirishnomalar',
  loading: 'Bildirishnomalar yuklanmoqda…',
  emptyTitle: 'Hozircha hech narsa yo‘q',
  emptyBody: 'E’lonlar va yangiliklar shu yerda paydo bo‘ladi.',
  unreadSummary: (n) => `${n} ta o‘qilmagan · o‘qish uchun ustiga bosing`,
  allCaughtUp: 'Hammasi o‘qilgan',
  readAll: 'Hammasini o‘qish',
  gotIt: 'Tushunarli',
  unread: 'O‘qilmagan',
  kind: { broadcast: 'E’lon', system: 'Yangilik' }
};
