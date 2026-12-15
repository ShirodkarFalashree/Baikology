const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide your first or preferred name'],
      trim: true,
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Please provide your email address'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email address',
      ],
    },
    googleId: {
  type: String,
  unique: true,
  sparse: true,
  default: undefined,
},
authProvider: {
  type: String,
  enum: ['local', 'google', 'both'],
  default: 'local',
},
    password: {
  type: String,
  required: function () {
    return !this.googleId;
  },
  minlength: [8, 'Password must be at least 8 characters'],
  select: false,
},
    role: {
      type: String,
      enum: ['girl', 'partner','admin'],
      default: 'girl',
      index: true,
    },
    age: {
      type: Number,
      min: [13, 'Age must be at least 13'],
      max: [120, 'Please enter a valid age'],
      default: null,
    },
    lifeStage: {
  type: String,
  enum: [
    'teen',
    'young-adult',
    'adulthood',
    'older-adult',
    'mature',
  ],
  default: null,
},
    connectionCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    partnerConnectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PartnerConnection',
      default: null,
    },
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
    },
    isOnboardingCompleted: {
      type: Boolean,
      default: false,
    },
    questionnaire: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    pregnancyProfile: {
  type: mongoose.Schema.Types.Mixed,
  default: null,
},
    moodLogs: {
      type: [
        {
          date: { type: String, required: true }, // 'YYYY-MM-DD'
          label: { type: String, required: true },
          emoji: { type: String, required: true },
          color: { type: String },
          textColor: { type: String },
          note: { type: String, default: '' },
          loggedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    diaryMessages: {
      type: [
        {
          id: { type: String },
          sender: { type: String, enum: ['ai', 'user'], required: true },
          text: { type: String, required: true },
          moodContext: { type: String },
          moodShift: { type: String },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    healthChatMessages: {
      type: [
        {
          id: { type: String },
          sender: { type: String, enum: ['ai', 'user'], required: true },
          text: { type: String, required: true },
          detectedTopics: [{ type: String }],
          recommendedArticles: [{ type: String }],
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
        pregnancyChatMessages: {
      type: [
        {
          id: { type: String },
          sender: {
            type: String,
            enum: ['ai', 'user'],
            required: true,
          },
          text: { type: String, required: true },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    tunedTopics: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Generate unique BaiBond connection code for girl accounts
userSchema.statics.generateUniqueConnectionCode = function () {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'BAI-';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(crypto.randomInt(0, chars.length));
  }
  return code;
};

// Hash password and ensure girl accounts have a connection code
userSchema.pre('save', async function () {
  // Generate BaiBond connection code for girl accounts
  if ((this.role === 'girl' || !this.role) && !this.connectionCode) {
    this.connectionCode = this.constructor.generateUniqueConnectionCode();
  }

  // Skip password hashing if no password exists
  if (!this.isModified('password') || !this.password) return;

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare candidate password with stored hash
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Generate crypto token for password reset
userSchema.methods.createPasswordResetToken = function () {
  // Generate unhashed random token to send via email
  const resetToken = crypto.randomBytes(32).toString('hex');

  // Hash token to store in database
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  // Set expiration (1 hour from now)
  this.resetPasswordExpires = Date.now() + 60 * 60 * 1000;

  return resetToken;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
