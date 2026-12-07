import type { opinions as En } from '../en/opinions';

export const opinions: typeof En = {
  title: 'Fikrlar',
  cta: 'Loyihamiz haqida fikrlaringiz',
  loading: 'Fikrlar yuklanmoqda…',
  summary: (_count, n) => `${n} ta fikr · ismlar faqat tashkilotchilarga ko‘rinadi`,
  placeholder: 'Fikringizni yozing…',
  send: 'Yuborish',
  signIn: 'Fikr yozish uchun kiring',
  emoji: 'Emojilar',
  keyboard: 'Klaviatura',
  backspace: 'Oxirgi belgini o‘chirish',
  emojiGroups: { faces: 'Yuzlar', gestures: 'Qo‘llar', celebration: 'Yurak va bayram', books: 'Kitob va tabiat' },
  toLatest: 'Oxirgi fikrlarga o‘tish',
  emptyTitle: 'Birinchi bo‘lib fikr yozing',
  emptyBody: 'Fikringiz shu yerda darhol ko‘rinadi.',
  edit: 'Tahrirlash',
  editing: 'Tahrirlanmoqda',
  edited: 'tahrirlangan',
  delete: 'O‘chirish',
  deleteTitle: 'Bu fikr o‘chirilsinmi?',
  deleteBody: 'U hamma uchun yo‘qoladi va uni qaytarib bo‘lmaydi.',
  you: 'Siz',
  anonymous: 'Anonim'
};
