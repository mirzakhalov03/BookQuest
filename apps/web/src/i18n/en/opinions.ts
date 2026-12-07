import { pluralEn } from '../plural';

export const opinions = {
  title: 'Opinions',
  cta: 'Your thoughts on our project',
  loading: 'Opening the chat…',
  summary: (count: number, n: string) => `${n} ${pluralEn(count, 'message', 'messages')} · only organisers see names`,
  placeholder: 'Write your opinion…',
  send: 'Send',
  signIn: 'Sign in to write',
  emoji: 'Emoji',
  keyboard: 'Keyboard',
  backspace: 'Delete the last symbol',
  emojiGroups: { faces: 'Faces', gestures: 'Gestures', celebration: 'Hearts and celebration', books: 'Books and nature' },
  toLatest: 'Go to the latest messages',
  emptyTitle: 'Be the first to write',
  emptyBody: 'Your opinion will appear here right away.',
  edit: 'Edit',
  editing: 'Editing',
  edited: 'edited',
  delete: 'Delete',
  deleteTitle: 'Delete this message?',
  deleteBody: 'It disappears for everyone and can’t be brought back.',
  you: 'You',
  anonymous: 'Anonymous'
};
