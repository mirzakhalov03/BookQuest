# Admin Quiz Trial Implementation Plan

**Goal:** One private run of the closed quiz per admin, on the real engine and screens, outside the competition.
**Spec:** `docs/superpowers/specs/2026-12-07-admin-quiz-trial-design.md`

## Global constraints
- Trials live in `quiztrials`, unique on quest + user. They never write a `Result` or send a timing alert.
- Every trial route sits under `adminRoutes`; starting requires `now >= quizClosesAt`.
- No quest writes. `/quiz/*` behaviour is unchanged.

## Review focus
- Double-tap on start: one trial, same questions.
- Second try after finishing: 409 `already_completed`.
- Non-admin: 403. Real quiz still open: 409.
- Admin not registered: gets the first variant.
- Account merge when both accounts hold a trial: must not break the merge.

## Tasks
- [x] **1. API.** `models/quiz-trial.model.ts`; `QuizWindow.trial` selects the collection in `quiz-attempt.services.ts`;
      `services/quiz-trial.services.ts`; controllers and routes at `/admin/quiz/trial/{me,attempt,attempt/next,attempt/items/:index,attempt/review}`;
      merge handling. Check with a throwaway script against a local mongod covering every Review focus line, and that
      results, attempts and quest documents are byte-identical before and after.
- [x] **2. Web.** `features/quiz/lib/quizSource.tsx` (context: API base, cache keys, paths); hooks and pages read it;
      `/quiz/trial`, `/quiz/trial/play`, `/quiz/trial/review` behind `RequireAdmin`; button on `QuizzesPage` once the quiz has closed;
      copy in en/ru/uz. Check with typecheck, build and a phone-size browser run.
