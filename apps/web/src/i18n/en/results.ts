import { pluralEn } from '../plural';

export const results = {
  label: 'Results',
  loading: 'Tallying the scores…',
  nobodyTitle: 'No one finished the quiz',
  nobodyBody: 'The results are in, but nobody submitted an attempt this year.',
  fullLeaderboard: 'Full leaderboard',
  nothingTitle: 'Nothing to publish yet',
  nothingBody: "There's no quest running between editions. Check back once the next one opens.",
  notYetTitle: 'Not published yet',
  publishedIn: 'Results published in',
  publishedOn: (date: string) => `Results are published on ${date}`,
  finishedPrompt: (count: number, n: string) =>
    `${n} ${pluralEn(count, 'reader', 'readers')} finished the quiz. Sign in to see the full leaderboard and your rank.`,
  you: 'You',
  yourResult: 'Your result',
  amongFinishers: (count: number, n: string) => `among ${n} ${pluralEn(count, 'finisher', 'finishers')}`,
  quizAnalysis: 'Quiz analysis'
};
