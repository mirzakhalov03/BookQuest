import type { opinions as En } from '../en/opinions';

export const opinions: typeof En = {
  title: 'Отзывы',
  cta: 'Ваше мнение о проекте',
  loading: 'Загружаем отзывы…',
  summary: (_count, n) => `Сообщений: ${n} · имена видят только организаторы`,
  placeholder: 'Напишите отзыв…',
  send: 'Отправить',
  signIn: 'Войдите, чтобы написать',
  emoji: 'Эмодзи',
  keyboard: 'Клавиатура',
  backspace: 'Удалить последний символ',
  emojiGroups: { faces: 'Лица', gestures: 'Жесты', celebration: 'Сердца и праздник', books: 'Книги и природа' },
  toLatest: 'К последним сообщениям',
  emptyTitle: 'Напишите первый отзыв',
  emptyBody: 'Он сразу появится здесь.',
  edit: 'Изменить',
  editing: 'Редактирование',
  edited: 'изменено',
  delete: 'Удалить',
  deleteTitle: 'Удалить это сообщение?',
  deleteBody: 'Оно исчезнет для всех, вернуть его будет нельзя.',
  you: 'Вы',
  anonymous: 'Аноним'
};
