import type { Request, Response } from 'express';
import * as opinionService from '../services/opinion.services.js';
import { currentUser } from '../middlewares/auth.middleware.js';
import { ok } from '../utils/respond.js';

/** GET /api/v1/opinions */
export async function list(req: Request, res: Response): Promise<void> {
  const { cursor } = req.query as { cursor?: string };
  ok(res, await opinionService.listOpinions(req.currentUser ?? null, cursor));
}

/** POST /api/v1/opinions */
export async function create(req: Request, res: Response): Promise<void> {
  ok(res, await opinionService.createOpinion(currentUser(req), req.body), 201);
}

/** POST /api/v1/bot/opinions — written to the bot after rating. */
export async function createFromBot(req: Request, res: Response): Promise<void> {
  ok(res, await opinionService.createOpinionFromTelegram(req.body), 201);
}

/** PATCH /api/v1/opinions/:id */
export async function edit(req: Request, res: Response): Promise<void> {
  ok(res, await opinionService.editOpinion(currentUser(req), req.params.id as string, req.body));
}

/** DELETE /api/v1/opinions/:id (organisers), and /api/v1/bot/opinions/:id for the button in their group. */
export async function remove(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  await opinionService.deleteOpinion(id);
  ok(res, { id });
}
