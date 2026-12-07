import { z } from 'zod';
import { objectId } from './common.js';

export { writeOpinionSchema as writeOpinionBody } from '@bookquest/shared';
export const opinionIdParams = z.object({ id: objectId });
export const listOpinionsQuery = z.object({ cursor: objectId.optional() });
