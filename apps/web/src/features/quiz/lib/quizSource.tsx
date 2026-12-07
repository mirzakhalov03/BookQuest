import { createContext, useContext } from 'react';
import { Outlet } from 'react-router';
import { quizKeys, trialKeys, type QuizKeys } from '../api/quizKeys';

/** Which quiz the shared screens play: the competition, or an organiser's private trial of it. */
export interface QuizSource {
  api: string;
  keys: QuizKeys;
  home: string;
  isTrial: boolean;
}

// Module constants: hooks list these in dependency arrays, so identity must be stable.
const COMPETITION: QuizSource = { api: '/quiz', keys: quizKeys, home: '/quiz', isTrial: false };
const TRIAL: QuizSource = { api: '/admin/quiz/trial', keys: trialKeys, home: '/quiz/trial', isTrial: true };

const QuizSourceContext = createContext(COMPETITION);

export const useQuizSource = () => useContext(QuizSourceContext);

/** Layout route for `/quiz/trial/*`. */
export function TrialSource() {
  return (
    <QuizSourceContext value={TRIAL}>
      <Outlet />
    </QuizSourceContext>
  );
}
