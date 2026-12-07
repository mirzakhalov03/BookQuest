import { BROADCAST_AUDIENCES, BROADCAST_BUTTONS, BROADCAST_STATUSES } from '@bookquest/shared';
import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { formatEntitySchema } from './format-entity.schema.js';

/**
 * A sent-history record for admin's own list. Participants never read this
 * directly — they read the `Notification` rows it fanned out into.
 */
const broadcastSchema = new Schema(
  {
    // No `trim`: entity offsets point into the exact string; the validator already trimmed it.
    message: { type: String, required: true },
    entities: { type: [formatEntitySchema], default: [] },
    // Stored as our cover path (see cover.services); also keeps the orphan sweep off the file.
    photoUrl: { type: String, default: null },
    captionAbove: { type: Boolean, default: false },
    buttons: { type: [{ type: String, enum: BROADCAST_BUTTONS }], default: [] },
    // Rows from before audiences existed all went to everyone.
    audience: { type: String, enum: BROADCAST_AUDIENCES, default: 'everyone' },
    /** Null = sent by the system (the results announcement). */
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    recipientCount: { type: Number, required: true, min: 0 },
    // Default 'sent', not 'sending': rows written before this field existed were delivered in-request.
    status: { type: String, enum: BROADCAST_STATUSES, default: 'sent' },
    dmCount: { type: Number, default: 0, min: 0 },
    sentCount: { type: Number, default: 0, min: 0 },
    failedCount: { type: Number, default: 0, min: 0 },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

broadcastSchema.index({ createdAt: -1 });

export type BroadcastAttributes = InferSchemaType<typeof broadcastSchema>;
export type BroadcastDocument = HydratedDocument<BroadcastAttributes>;
export const BroadcastModel = model('Broadcast', broadcastSchema);
