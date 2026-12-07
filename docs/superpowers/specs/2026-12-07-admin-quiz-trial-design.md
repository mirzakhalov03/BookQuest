# Admin quiz trial: design

Status: approved 2026-12-07

## Intent
The quiz is over. An organiser wants to sit it once, on their phone, exactly as a participant did,
and keep the result, without entering the competition.

## Goals
- Start from Admin → Quizzes; works inside Telegram on a phone.
- Same rules, questions, shuffling, timers, locking and finish as the real quiz, on the same engine and screens.
- Score, time and answer review available immediately after finishing, and again later from the same button.
- One try per admin per edition. Leaving midway does not pause the current question's timer.

## Non-goals
- Practice mode for participants; retakes; a list of other admins' trials.

## Anti-goals
- Any effect on quest dates, ranks, certificates, live stats, quiz locks or the sweep.

## Constraints
- Server-side admin check on every trial route.
- Available only once the real quiz has closed, so the questions never leak early through this path.
- Never writes a `Result`.

## Approaches
1. **Separate trials collection, same engine (chosen).** Existing queries cannot see trials, so nothing can leak.
   Costs threading the collection through the attempt engine.
2. Practice flag on real attempts. Less code upfront, but every leaderboard and stats query must remember to exclude it.
3. Reopen the quest dates. Rejected: opens the quiz to everyone and would re-rank published results.

## Design
- A trial has a private window: it opens at start and closes after the quiz's total time plus slack.
  Its results count as published as soon as it is completed.
- Variant: the admin's own group when registered, else the first quiz.
- Unique on quest + user, which enforces the single try.
- Web: the play and review screens are reused with a trial source, under separate routes and cache keys,
  so `/quiz` redirecting to `/results` after results day does not block it.

## Left to the builder
Route names, window slack, copy (en/ru/uz), and how the engine receives its collection.
