import type { Types } from 'mongoose';
import type { AttemptReview, AttemptState, PutAttemptItemPayload, QuizOverview, QuizOverviewState } from '@bookquest/shared';
import type { QuestDocument } from '../models/quest.model.js';
import type { AttemptRow } from '../models/quiz-attempt.model.js';
import { QuizTrialModel, type TrialRow } from '../models/quiz-trial.model.js';
import type { UserDocument } from '../models/user.model.js';
import { ApiError } from '../utils/api-error.js';
import { isDuplicateKeyError } from '../utils/mongo.js';
import { findParticipantForUser } from './participant.services.js';
import { findCurrentQuestDocument } from './quest.services.js';
import {
  attemptDocument,
  buildItems,
  getAttemptState,
  getReview,
  groupOf,
  putItem,
  serveNext,
  settleAttempt,
  stateOfExisting,
  toAttemptState,
  toOverviewAttempt,
  type PlayContext,
  type QuizWindow
} from './quiz-attempt.services.js';
import { loadQuizForAttempt, type AttemptQuiz } from './quiz.services.js';

/* An organiser sits the closed quiz once, on the real engine, outside the competition. */

// Room to come back after an interruption; each question still has its own timer.
const SLACK_MS = 24 * 60 * 60 * 1000;

/** Scores open at once: there is no results day to wait for. */
const trialWindow = (closesAt: Date): QuizWindow => ({ quizClosesAt: closesAt, resultsAt: new Date(0), trial: true });

const isClosed = (quest: QuestDocument, now: Date): boolean => now >= quest.quizClosesAt;

function findTrial(quest: QuestDocument, user: UserDocument): Promise<TrialRow | null> {
  return QuizTrialModel.findOne({ quest: quest._id, user: user._id }).lean<TrialRow>();
}

async function requireTrial(user: UserDocument, now = new Date()): Promise<PlayContext> {
  const quest = await findCurrentQuestDocument();
  const trial = quest && (await findTrial(quest, user));
  if (!trial) throw ApiError.notFound('You have not started the quiz yet.', { reason: 'not_started' });
  return { quest: trialWindow(trial.closesAt), attempt: trial, now };
}

/** The variant the organiser's own number gets, or the first when they aren't registered. */
async function trialQuiz(quest: QuestDocument, user: UserDocument): Promise<(AttemptQuiz & { group: number }) | null> {
  const config = quest.quizConfig;
  if (!config) return null;
  const participant = await findParticipantForUser(user, quest);
  const group = participant ? groupOf(config, participant) : 0;
  return { ...(await loadQuizForAttempt(String(config.quizzes[group]))), group };
}

function trialState(quest: QuestDocument, trial: AttemptRow | null, hasQuiz: boolean, now: Date): QuizOverviewState {
  if (trial) return trial.status;
  if (!hasQuiz) return 'not_configured';
  return isClosed(quest, now) ? 'open' : 'upcoming';
}

export async function getTrialOverview(user: UserDocument, now = new Date()): Promise<QuizOverview> {
  const serverNow = now.toISOString();
  const quest = await findCurrentQuestDocument();
  if (!quest) return { state: 'no_quest', serverNow, window: null, quiz: null, attempt: null };

  const found = await findTrial(quest, user);
  const window = found && trialWindow(found.closesAt);
  const trial = found && window ? await settleAttempt(found, window, now) : null;
  const assigned = await trialQuiz(quest, user);

  return {
    state: trialState(quest, trial, assigned !== null, now),
    serverNow,
    window: null,
    quiz: assigned && {
      title: assigned.quiz.title,
      description: assigned.quiz.description ?? null,
      questionCount: assigned.shape.questionCount,
      totalSeconds: assigned.shape.totalSeconds
    },
    attempt: trial && window ? toOverviewAttempt(trial, window, now) : null
  };
}

export async function startTrial(user: UserDocument): Promise<{ state: AttemptState; created: boolean }> {
  const now = new Date();
  const quest = await findCurrentQuestDocument();
  if (!quest) throw ApiError.notFound('No quiz is scheduled right now.', { reason: 'not_configured' });

  const existing = await findTrial(quest, user);
  if (existing) return { state: await stateOfExisting(existing, trialWindow(existing.closesAt), now), created: false };

  // Never before the close: this path must not show anyone the questions early.
  if (!isClosed(quest, now)) throw ApiError.conflict('You can try the quiz once it has closed.', { reason: 'window_not_closed' });
  const assigned = await trialQuiz(quest, user);
  if (!assigned?.valid) throw ApiError.conflict('The quiz is not ready yet.', { reason: 'not_configured' });

  const { quiz, content, shape, group } = assigned;
  const closesAt = new Date(now.getTime() + shape.totalSeconds * 1000 + SLACK_MS);
  const trial = {
    ...attemptDocument(
      {
        quest: quest._id,
        // Trials belong to the account, not to a place in the competition.
        participant: null as unknown as Types.ObjectId,
        user: user._id,
        quiz: quiz._id,
        quizRevision: quiz.revision,
        group,
        startedAt: now,
        items: buildItems(content, quiz.voidedQuestionIds)
      },
      now
    ),
    closesAt
  };

  try {
    await QuizTrialModel.collection.insertOne(trial);
    return { state: toAttemptState(trial, trialWindow(closesAt), now), created: true };
  } catch (error) {
    // A double tap: the unique index picked a winner; return theirs.
    if (!isDuplicateKeyError(error)) throw error;
    const winner = await findTrial(quest, user);
    if (!winner) throw error;
    return { state: await stateOfExisting(winner, trialWindow(winner.closesAt), now), created: false };
  }
}

export const getTrialState = (user: UserDocument): Promise<AttemptState> => getAttemptState(user, requireTrial);

export const serveNextInTrial = (user: UserDocument, receivedAt?: Date): Promise<AttemptState> =>
  serveNext(user, receivedAt, requireTrial);

export const putTrialItem = (
  user: UserDocument,
  index: number,
  body: PutAttemptItemPayload,
  receivedAt?: Date
): Promise<AttemptState> => putItem(user, index, body, receivedAt, requireTrial);

export const getTrialReview = (user: UserDocument): Promise<AttemptReview> => getReview(user, requireTrial);
