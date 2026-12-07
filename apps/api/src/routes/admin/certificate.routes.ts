import { Router } from 'express';
import * as adminCertificateController from '../../controllers/admin/certificate.controllers.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { certificateDesignParams, certificateRecipientParams } from '../../validators/certificate.validators.js';

export const adminCertificateRoutes: Router = Router();

adminCertificateRoutes.get('/delivery', adminCertificateController.getDelivery);
adminCertificateRoutes.post('/send', adminCertificateController.sendCertificates);
adminCertificateRoutes.get('/recipients', adminCertificateController.listRecipients);
adminCertificateRoutes.get(
  '/recipients/:participantId/image.png',
  validate(certificateRecipientParams, 'params'),
  adminCertificateController.getRecipientImage
);
adminCertificateRoutes.get(
  '/designs/:slot.jpg',
  validate(certificateDesignParams, 'params'),
  adminCertificateController.getDesign
);
