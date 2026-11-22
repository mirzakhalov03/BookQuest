import type { notifications as En } from '../en/notifications';
import { pluralRu } from '../plural';

export const notifications: typeof En = {
  title: 'Уведомления',
  loading: 'Загружаем уведомления…',
  emptyTitle: 'Пока ничего нет',
  emptyBody: 'Здесь появятся объявления и новости.',
  unreadSummary: (n) => `${n} ${pluralRu(n, 'непрочитанное', 'непрочитанных', 'непрочитанных')} · нажмите, чтобы открыть`,
  allCaughtUp: 'Всё прочитано',
  readAll: 'Прочитать все',
  gotIt: 'Понятно',
  unread: 'Не прочитано',
  kind: { broadcast: 'Объявление', system: 'Новость' }
};
