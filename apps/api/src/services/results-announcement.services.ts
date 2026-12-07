import { logger } from '../config/logger.js';
import { QuestModel } from '../models/quest.model.js';
import { sendBroadcast } from './broadcast.services.js';
import { ensureRanked } from './result.services.js';

/** Past this, "results are out" is old news: an admin decides whether to send it by hand. */
const MAX_LATE_MS = 60 * 60 * 1000;

const HEADLINE = '🎉 Natijalar e’lon qilindi!';
const MESSAGE = `${HEADLINE}\n\n🏆 Natijalarni ko‘ring! Testni yakunlaganlarning sertifikatlari ham tayyor.`;

/** Tells everyone registered, once, when `resultsAt` arrives. Safe to call on a timer. */
export async function announceResultsIfDue(now = new Date()): Promise<void> {
  const due = {
    isCurrent: true,
    resultsAt: { $lte: now, $gt: new Date(now.getTime() - MAX_LATE_MS) },
    resultsAnnouncedAt: null
  };
  const quest = await QuestModel.findOne(due);
  if (!quest) return;

  // Ranked first, so the crowd this message brings finds the podium ready.
  await ensureRanked(quest);

  // Re-checks `due`: an admin may have moved the date, or another tick may have claimed it.
  const claim = await QuestModel.updateOne({ ...due, _id: quest._id }, { $set: { resultsAnnouncedAt: now } });
  if (claim.modifiedCount === 0) return;

  try {
    await sendBroadcast(
      {
        message: MESSAGE,
        entities: [{ type: 'bold', offset: 0, length: HEADLINE.length }],
        photoUrl: null,
        captionAbove: false,
        buttons: ['openApp'],
        audience: 'registered'
      },
      null
    );
    logger.info({ edition: quest.edition }, 'Results announced');
  } catch (error) {
    // It throws only before the first DM, so the next tick can safely try again.
    await QuestModel.updateOne({ _id: quest._id }, { $set: { resultsAnnouncedAt: null } });
    throw error;
  }
}
