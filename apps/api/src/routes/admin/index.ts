import { Router } from 'express';
import { requireAdmin, requireUser } from '../../middlewares/auth.middleware.js';
import { adminParticipantRoutes } from './participant.routes.js';
import { adminQuestRoutes } from './quest.routes.js';
import { adminStatsRoutes } from './stats.routes.js';
import { adminBroadcastRoutes } from './broadcast.routes.js';
import { adminCoverRoutes } from './cover.routes.js';
import { adminInteractionRoutes } from './interaction.routes.js';
import { adminCertificateRoutes } from './certificate.routes.js';
import { adminQuizTrialRoutes } from './quiz-trial.routes.js';
import { adminQuizOpsRoutes, adminQuizRoutes } from './quiz.routes.js';

export const adminRoutes: Router = Router();

/* Authorization is applied here, at the mount, rather than route by route.
   A new admin endpoint is then protected by existing, not by remembering. */
adminRoutes.use(requireUser, requireAdmin);

adminRoutes.use('/participants', adminParticipantRoutes);
adminRoutes.use('/quests', adminQuestRoutes);
adminRoutes.use('/stats', adminStatsRoutes);
adminRoutes.use('/broadcasts', adminBroadcastRoutes);
adminRoutes.use('/covers', adminCoverRoutes);
adminRoutes.use('/interactions', adminInteractionRoutes);
adminRoutes.use('/certificates', adminCertificateRoutes);
adminRoutes.use('/quizzes', adminQuizRoutes);
adminRoutes.use('/quiz/trial', adminQuizTrialRoutes);
adminRoutes.use('/quiz', adminQuizOpsRoutes);
