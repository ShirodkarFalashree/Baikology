const mongoose = require('mongoose');

const baibondInsightSchema = new mongoose.Schema(
  {
    girlId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    connectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PartnerConnection',
      default: null,
    },
    partnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    insightType: {
      type: String,
      enum: ['emotional_state', 'craving', 'preference', 'need', 'explicit_wish'],
      required: true,
    },
    detectedIntent: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    item: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
    },
    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    emotionalContext: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    suggestedAction: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    partnerTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    partnerNotification: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    fingerprint: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['shared', 'held_private', 'revoked'],
      default: 'held_private',
      index: true,
    },
    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PartnerNotification',
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

baibondInsightSchema.index({ girlId: 1, createdAt: -1 });
baibondInsightSchema.index({ girlId: 1, fingerprint: 1, createdAt: -1 });

module.exports = mongoose.model('BaiBondInsight', baibondInsightSchema);
