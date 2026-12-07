const keysFor = (scope: string) => ({
  all: [scope] as const,
  me: () => [scope, 'me'] as const,
  attempt: () => [scope, 'attempt'] as const,
  review: () => [scope, 'review'] as const
});

export type QuizKeys = ReturnType<typeof keysFor>;

export const quizKeys = keysFor('quiz');
export const trialKeys = keysFor('quiz-trial');
