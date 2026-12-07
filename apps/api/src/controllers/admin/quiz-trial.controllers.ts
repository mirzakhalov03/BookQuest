import type { Request, Response } from 'express';
import type { PutAttemptItemPayload } from '@bookquest/shared';
import * as trialService from '../../services/quiz-trial.services.js';
import { currentUser } from '../../middlewares/auth.middleware.js';
import { auditAdmin } from '../../utils/audit.js';
import { ok } from '../../utils/respond.js';
import type { AttemptItemParams } from '../../validators/quiz.validators.js';

/** GET /api/v1/admin/quiz/trial/me */
export async function getOverview(req: Request, res: Response): Promise<void> {
  ok(res, await trialService.getTrialOverview(currentUser(req)));
}

/** POST /api/v1/admin/quiz/trial/attempt — 201 when this call created it. */
export async function startTrial(req: Request, res: Response): Promise<void> {
  const { state, created } = await trialService.startTrial(currentUser(req));
  if (created) auditAdmin(req, 'start-quiz-trial', { trialId: state.attemptId });
  ok(res, state, created ? 201 : 200);
}

/** GET /api/v1/admin/quiz/trial/attempt */
export async function getTrial(req: Request, res: Response): Promise<void> {
  ok(res, await trialService.getTrialState(currentUser(req)));
}

/** POST /api/v1/admin/quiz/trial/attempt/next */
export async function next(req: Request, res: Response): Promise<void> {
  ok(res, await trialService.serveNextInTrial(currentUser(req), req.receivedAt));
}

/** PUT /api/v1/admin/quiz/trial/attempt/items/:index */
export async function putItem(req: Request, res: Response): Promise<void> {
  const { index } = req.params as unknown as AttemptItemParams;
  ok(res, await trialService.putTrialItem(currentUser(req), index, req.body as PutAttemptItemPayload, req.receivedAt));
}

/** GET /api/v1/admin/quiz/trial/attempt/review */
export async function getReview(req: Request, res: Response): Promise<void> {
  ok(res, await trialService.getTrialReview(currentUser(req)));
}
