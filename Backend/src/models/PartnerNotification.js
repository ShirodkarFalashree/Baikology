const mongoose = require('mongoose');

const partnerNotificationSchema = new mongoose.Schema(
  {
    recipientId: {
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
    type: {
      type: String,
      enum: [
        'connection_request',
        'connection_accepted',
        'cycle_phase_update',
        'upcoming_period_reminder',
        'emotional_wellbeing_hint',
        'care_suggestion',
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    suggestedAction: {
      type: String,
      default: '',
      trim: true,
      maxlength: 240,
    },
    readAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      index: { expireAfterSeconds: 0 },
    },
  },
  {
    timestamps: true,
  }
);

partnerNotificationSchema.index({ recipientId: 1, createdAt: -1 });

module.exports = mongoose.model('PartnerNotification', partnerNotificationSchema);
