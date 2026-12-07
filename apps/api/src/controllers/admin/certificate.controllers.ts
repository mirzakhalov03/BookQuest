import type { Request, Response } from 'express';
import type { DesignSlot } from '../../certificates/edition-art.js';
import * as deliveryService from '../../services/certificate-delivery.services.js';
import * as recipientService from '../../services/certificate-recipients.services.js';
import { currentUser } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/respond.js';

/** POST /api/v1/admin/certificates/send — 202: sending continues in the background. */
export async function sendCertificates(req: Request, res: Response): Promise<void> {
  ok(res, await deliveryService.startCertificateDelivery(currentUser(req)), 202);
}

/** GET /api/v1/admin/certificates/delivery */
export async function getDelivery(_req: Request, res: Response): Promise<void> {
  ok(res, await deliveryService.getDeliveryStatus());
}

/** GET /api/v1/admin/certificates/recipients */
export async function listRecipients(_req: Request, res: Response): Promise<void> {
  ok(res, await recipientService.listRecipients());
}

/** GET /api/v1/admin/certificates/recipients/:participantId/image.png */
export async function getRecipientImage(req: Request, res: Response): Promise<void> {
  const png = await recipientService.getRecipientImage(String(req.params.participantId));
  // Ranks and names can still change, so the browser must never show an old one.
  res.setHeader('Cache-Control', 'private, no-store');
  res.type('png').send(png);
}

/** GET /api/v1/admin/certificates/designs/:slot.jpg */
export async function getDesign(req: Request, res: Response): Promise<void> {
  const jpeg = await recipientService.getBlankDesign(req.params.slot as DesignSlot);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.type('jpeg').send(jpeg);
}
