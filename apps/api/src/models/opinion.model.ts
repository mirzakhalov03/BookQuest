import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

/** A message in the public opinions chat. Name and mascot are read from the author, so they stay current. */
const opinionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true },
    editedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export type OpinionRow = InferSchemaType<typeof opinionSchema> & { _id: Types.ObjectId; createdAt: Date };
export const OpinionModel = model('Opinion', opinionSchema);
