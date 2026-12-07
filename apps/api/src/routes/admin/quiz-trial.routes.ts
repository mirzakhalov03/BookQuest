import { Router } from 'express';
import * as trialController from '../../controllers/admin/quiz-trial.controllers.js';
import { quizRateLimit } from '../../middlewares/rate-limit.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { attemptItemParams, putAttemptItemBody } from '../../validators/quiz.validators.js';

/** Mounted at `/admin/quiz/trial`; mirrors `/quiz`, so the web app plays either by swapping the base path. */
export const adminQuizTrialRoutes: Router = Router();

// As in `/quiz`: no cache may replay a state that changes every second.
adminQuizTrialRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
adminQuizTrialRoutes.use(quizRateLimit);

adminQuizTrialRoutes.get('/me', trialController.getOverview);
adminQuizTrialRoutes.post('/attempt', trialController.startTrial);
adminQuizTrialRoutes.get('/attempt', trialController.getTrial);
adminQuizTrialRoutes.get('/attempt/review', trialController.getReview);
adminQuizTrialRoutes.post('/attempt/next', trialController.next);
adminQuizTrialRoutes.put(
  '/attempt/items/:index',
  validate(attemptItemParams, 'params'),
  validate(putAttemptItemBody),
  trialController.putItem
);
