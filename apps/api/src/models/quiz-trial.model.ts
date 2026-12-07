import { model } from 'mongoose';
import { quizAttemptSchema, type AttemptRow, type QuizAttemptModel } from './quiz-attempt.model.js';

/*
 * An organiser's private run of a closed quiz. Its own collection, so ranks, certificates,
 * live stats and the sweep can't pick one up by forgetting a filter.
 */
const quizTrialSchema = quizAttemptSchema.clone();
quizTrialSchema.clearIndexes();
quizTrialSchema.add({ closesAt: { type: Date, required: true } });
// Always null: a trial belongs to the account, registered or not.
quizTrialSchema.path('participant').required(false);
// One try per organiser per quest.
quizTrialSchema.index({ quest: 1, user: 1 }, { unique: true, name: 'quest_user_unique' });

export type TrialRow = AttemptRow & { closesAt: Date };
// Typed as the attempt model: the engine runs on either.
export const QuizTrialModel = model('QuizTrial', quizTrialSchema) as unknown as typeof QuizAttemptModel;
