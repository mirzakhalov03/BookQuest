import type { QueryFilter } from 'mongoose';
import type { BroadcastAudience } from '@bookquest/shared';
import { ParticipantModel } from '../models/participant.model.js';
import type { UserAttributes } from '../models/user.model.js';
import { adminTelegramIds } from '../config/env.js';
import { findCurrentQuestDocument } from './quest.services.js';

type UserFilter = QueryFilter<UserAttributes>;

/**
 * Every audience as a `User` filter, from one lookup of who's registered.
 * The one definition the broadcast and the "Not registered yet" roster share,
 * so the count on one screen is the list on the other.
 */
export async function audienceFilters(): Promise<Record<BroadcastAudience, UserFilter>> {
  const quest = await findCurrentQuestDocument();
  // One id per registration; fine into the tens of thousands, past that this wants a $lookup.
  const registered = quest ? await ParticipantModel.distinct('user', { quest: quest._id }) : [];

  return {
    everyone: {},
    registered: { _id: { $in: registered } },
    // Admins aren't prospects: leaving them out keeps "nudge the unregistered" from pinging the organisers.
    unregistered: {
      _id: { $nin: registered },
      role: { $ne: 'admin' },
      telegramUserId: { $nin: [...adminTelegramIds] }
    }
  };
}
