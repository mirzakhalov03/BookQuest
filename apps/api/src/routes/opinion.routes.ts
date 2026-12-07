import { Router } from 'express';
import * as opinionController from '../controllers/opinion.controllers.js';
import { optionalUser, requireAdmin, requireUser } from '../middlewares/auth.middleware.js';
import { opinionRateLimit } from '../middlewares/rate-limit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { listOpinionsQuery, opinionIdParams, writeOpinionBody } from '../validators/opinion.validators.js';

export const opinionRoutes: Router = Router();

opinionRoutes.get('/', optionalUser, validate(listOpinionsQuery, 'query'), opinionController.list);
// Validated before the limiter, so a rejected draft doesn't use up a post.
opinionRoutes.post('/', requireUser, validate(writeOpinionBody), opinionRateLimit, opinionController.create);
opinionRoutes.patch(
  '/:id',
  requireUser,
  validate(opinionIdParams, 'params'),
  validate(writeOpinionBody),
  opinionRateLimit,
  opinionController.edit
);
opinionRoutes.delete('/:id', requireUser, requireAdmin, validate(opinionIdParams, 'params'), opinionController.remove);
