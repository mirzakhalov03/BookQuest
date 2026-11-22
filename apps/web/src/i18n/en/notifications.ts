export const notifications = {
  title: 'Notifications',
  loading: 'Reading notifications…',
  emptyTitle: 'Nothing yet',
  emptyBody: 'Announcements and updates will show up here.',
  unreadSummary: (n: number) => `${n} unread · tap one to read it`,
  allCaughtUp: 'All caught up',
  readAll: 'Read all',
  gotIt: 'Got it',
  unread: 'Unread',
  kind: { broadcast: 'Announcement', system: 'Update' }
};
