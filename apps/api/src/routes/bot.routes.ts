import { Router } from 'express';
import * as botController from '../controllers/bot.controllers.js';
import * as opinionController from '../controllers/opinion.controllers.js';
import { validate } from '../middlewares/validate.middleware.js';
import { requireBotService } from '../middlewares/bot-service.middleware.js';
import { botInteractionsBody, botUserUpsertBody } from '../validators/bot.validators.js';
import { opinionIdParams } from '../validators/opinion.validators.js';

export const botRoutes: Router = Router();

botRoutes.post('/users', requireBotService, validate(botUserUpsertBody), botController.upsertUser);
// Its 256 kb body limit is mounted in app.ts, ahead of the global parser.
botRoutes.post(
  '/interactions',
  requireBotService,
  validate(botInteractionsBody),
  botController.recordInteractions
);
botRoutes.delete('/opinions/:id', requireBotService, validate(opinionIdParams, 'params'), opinionController.remove);
