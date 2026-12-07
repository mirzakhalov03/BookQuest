import { Router } from 'express';
import * as botController from '../controllers/bot.controllers.js';
import * as opinionController from '../controllers/opinion.controllers.js';
import { validate } from '../middlewares/validate.middleware.js';
import { opinionRateLimit } from '../middlewares/rate-limit.middleware.js';
import { requireBotService } from '../middlewares/bot-service.middleware.js';
import { opinionIdParams } from '../validators/opinion.validators.js';
import { botInteractionsBody, botOpinionBody, botRatingBody, botUserUpsertBody } from '../validators/bot.validators.js';

export const botRoutes: Router = Router();

botRoutes.post('/users', requireBotService, validate(botUserUpsertBody), botController.upsertUser);
botRoutes.post('/ratings', requireBotService, validate(botRatingBody), botController.recordRating);
// Its 256 kb body limit is mounted in app.ts, ahead of the global parser.
botRoutes.post(
  '/interactions',
  requireBotService,
  validate(botInteractionsBody),
  botController.recordInteractions
);
botRoutes.post('/opinions', requireBotService, validate(botOpinionBody), opinionRateLimit, opinionController.createFromBot);
botRoutes.delete('/opinions/:id', requireBotService, validate(opinionIdParams, 'params'), opinionController.remove);
