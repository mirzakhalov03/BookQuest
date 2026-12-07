import { z } from 'zod';
import { objectId } from './common.js';

// Loose on purpose: normalizeCertificateCode decides; this only bounds the input.
export const certificateCodeParams = z.object({ code: z.string().min(6).max(32) });
export const certificateImageQuery = z.object({ download: z.literal('1').optional() });
export const certificateRecipientParams = z.object({ participantId: objectId });
export const certificateDesignParams = z.object({
  slot: z.enum(['participant', 'place-1', 'place-2', 'place-3', 'place-4', 'place-5'])
});
