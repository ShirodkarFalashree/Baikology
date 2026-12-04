const mongoose = require('mongoose');

const partnerConnectionSchema = new mongoose.Schema(
  {
    girlId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    partnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'disconnected'],
      default: 'pending',
      index: true,
    },
    permissions: {
      shareCycle: { type: Boolean, default: false },
      sharePeriodDate: { type: Boolean, default: false },
      shareMood: { type: Boolean, default: false },
      shareAIHints: { type: Boolean, default: false },
    },
    connectedAt: {
      type: Date,
      default: null,
    },
    disconnectedAt: {
      type: Date,
      default: null,
    },
    lastHintSentAt: {
      type: Date,
      default: null,
    },
    lastHintEmotion: {
      type: String,
      default: null,
    },
    lastCycleNotifiedKey: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Atomic DB-level safeguards:
// 1. Each girl can have ONLY ONE active ('accepted') partner.
partnerConnectionSchema.index(
  { girlId: 1 },
  { unique: true, partialFilterExpression: { status: 'accepted' } }
);

// 2. Each partner can connect to ONLY ONE active ('accepted') girl.
partnerConnectionSchema.index(
  { partnerId: 1 },
  { unique: true, partialFilterExpression: { status: 'accepted' } }
);

// 3. Prevent duplicate pending requests between the same girl and partner.
partnerConnectionSchema.index(
  { girlId: 1, partnerId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);

module.exports = mongoose.model('PartnerConnection', partnerConnectionSchema);
