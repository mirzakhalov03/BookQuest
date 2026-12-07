import type { format as En } from '../en/format';

export const format: typeof En = {
  justNow: 'только что',
  minutesAgo: (n) => `${n} мин назад`,
  hoursAgo: (n) => `${n} ч назад`,
  countdownAria: 'Осталось времени',
  days: 'Дни',
  hours: 'Часы',
  minutes: 'Минуты',
  seconds: 'Секунды',
  manualDates: null
};
