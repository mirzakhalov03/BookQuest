import { certificateTier, type CertificateRecipients } from '@bookquest/shared';
import { hasEditionArt, readEditionArt, type DesignSlot } from '../certificates/edition-art.js';
import { ResultModel } from '../models/result.model.js';
import type { QuestDocument } from '../models/quest.model.js';
import { ApiError } from '../utils/api-error.js';
import { renderWithDesign } from './certificate-design.services.js';
import { buildCertificateData } from './certificate.services.js';
import { participantsById } from './participant-lookup.services.js';
import { requireCurrentQuestDocument } from './quest.services.js';
import { RANK_ORDER } from './result.services.js';

/** Finishers in rank order. Reads only: before results day the rank is the one the ranker would give. */
async function rankedResults(quest: QuestDocument) {
  const results = await ResultModel.find({ quest: quest._id })
    .sort(RANK_ORDER)
    .select('participant rank score total durationMs certificateCode')
    .lean();
  return results
    .map((result, index) => ({ ...result, rank: result.rank ?? index + 1 }))
    .sort((a, b) => a.rank - b.rank);
}

export async function listRecipients(): Promise<CertificateRecipients> {
  const quest = await requireCurrentQuestDocument();
  const results = await rankedResults(quest);
  const people = await participantsById(results.map((result) => result.participant));

  return {
    recipients: results.flatMap(({ participant, rank, score, total, durationMs }) => {
      const person = people.get(String(participant));
      if (!person) return [];
      return [{ participantId: String(participant), ...person, rank, score, total, durationMs, ...certificateTier(rank) }];
    }),
    builtInArt: hasEditionArt(quest.year),
    isPublished: new Date() >= quest.resultsAt
  };
}

/** The same render that gets sent, so what the admin checks is what the person receives. */
export async function getRecipientImage(participantId: string): Promise<Buffer> {
  const quest = await requireCurrentQuestDocument();
  const results = await rankedResults(quest);
  const result = results.find((row) => String(row.participant) === participantId);
  const participant = result && (await participantsById([result.participant])).get(participantId);
  if (!result || !participant) throw ApiError.notFound('This person has no certificate.');

  const data = buildCertificateData({ result, participant, quest, finishedCount: results.length });
  return (await renderWithDesign(data, quest.certificateDesigns)).png;
}

/** Blank artwork. Admin only: a public blank would be a forgery kit. */
export async function getBlankDesign(slot: DesignSlot): Promise<Buffer> {
  const quest = await requireCurrentQuestDocument();
  if (!hasEditionArt(quest.year)) throw ApiError.notFound('This edition has no built-in certificate design.');
  return readEditionArt(quest.year, slot);
}
