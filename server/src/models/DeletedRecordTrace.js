import mongoose from 'mongoose';

/**
 * 60-Day Recycle / Audit Trace Vault
 * When an administrator deletes a Customer or Shagun Gullak Plan,
 * active records are completely cleared from operational tables and preserved
 * here for exactly 60 days (automatically purged via MongoDB TTL index).
 */
const deletedRecordTraceSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ['user_bundle', 'gullak_plan'],
      required: true,
      index: true,
    },
    originalId: {
      type: String,
      required: true,
      index: true,
    },
    identifier: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    displayName: {
      type: String,
      default: '',
      trim: true,
    },
    summary: {
      type: String,
      default: '',
      trim: true,
    },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    deletedByAdminId: {
      type: String,
      default: '',
    },
    deletedByAdminName: {
      type: String,
      default: 'Administrator',
    },
    deleteReason: {
      type: String,
      default: 'Removed by administrator',
      trim: true,
    },
    deletedAt: {
      type: Date,
      default: Date.now,
    },
    // MongoDB TTL index permanently deletes the trace document when current time passes purgeAt (60 days)
    purgeAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

// Auto-delete exactly at purgeAt (expireAfterSeconds: 0 means expire at the Date value in purgeAt)
deletedRecordTraceSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

const DeletedRecordTrace =
  mongoose.models.DeletedRecordTrace || mongoose.model('DeletedRecordTrace', deletedRecordTraceSchema);
export default DeletedRecordTrace;
