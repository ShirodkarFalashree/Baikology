const User = require('../models/User');
const MoodLog = require('../models/MoodLog');
const PartnerConnection = require('../models/PartnerConnection');
const PartnerNotification = require('../models/PartnerNotification');
const BaiBondInsight = require('../models/BaiBondInsight');
const {
  calculateSharedCycleInfo,
  getHintPreviews,
  getPartnerSupportSuggestions,
  syncCycleNotificationsForPartner,
} = require('../services/baibondService');

/**
 * Helper: verify authenticated user and role from DB (never trust client-side role or IDs)
 */
async function getVerifiedUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    const err = new Error('User not found.');
    err.status = 404;
    throw err;
  }
  if (!user.role) {
    user.role = 'girl';
  }
  return user;
}

/**
 * Girl: Get BaiBond status, connection code, active partner, and pending requests
 * GET /api/v1/baibond/status
 */
exports.getGirlBaiBondStatus = async (req, res) => {
  try {
    const girl = await getVerifiedUser(req.user.id);
    if (girl.role !== 'girl') {
      return res.status(403).json({
        success: false,
        detail: 'Access denied. Only girl accounts can manage BaiBond sharing settings.',
      });
    }

    // Ensure girl has a connection code
    if (!girl.connectionCode) {
      girl.connectionCode = User.generateUniqueConnectionCode();
      await User.findByIdAndUpdate(girl._id, { $set: { connectionCode: girl.connectionCode } });
    }

    const activeConnection = await PartnerConnection.findOne({
      girlId: girl._id,
      status: 'accepted',
    }).populate('partnerId', 'name email');

    const pendingRequests = await PartnerConnection.find({
      girlId: girl._id,
      status: 'pending',
    })
      .populate('partnerId', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      connectionCode: girl.connectionCode,
      activeConnection: activeConnection
        ? {
            id: activeConnection._id,
            status: activeConnection.status,
            connectedAt: activeConnection.connectedAt,
            permissions: activeConnection.permissions,
            partner: {
              name: activeConnection.partnerId?.name || 'Partner',
              email: activeConnection.partnerId?.email || '',
            },
          }
        : null,
      pendingRequests: pendingRequests.map((reqDoc) => ({
        id: reqDoc._id,
        status: reqDoc.status,
        createdAt: reqDoc.createdAt,
        partner: {
          name: reqDoc.partnerId?.name || 'Partner',
          email: reqDoc.partnerId?.email || '',
        },
      })),
      hintPreviews: getHintPreviews(girl?.name || girl?.questionnaire?.preferredName || null),
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to load BaiBond status.',
    });
  }
};

/**
 * Partner: Send connection request using girl's connection code or registered email
 * POST /api/v1/baibond/request
 */
exports.sendConnectionRequest = async (req, res) => {
  try {
    const partner = await getVerifiedUser(req.user.id);
    if (partner.role !== 'partner') {
      return res.status(403).json({
        success: false,
        detail: 'Only partner accounts can send connection requests.',
      });
    }

    const { identifier } = req.body; // connectionCode or girl's email
    if (!identifier || !identifier.trim()) {
      return res.status(400).json({
        success: false,
        detail: "Please provide her connection code or registered email address.",
      });
    }

    // Check if partner already has an active connection
    const existingPartnerActive = await PartnerConnection.findOne({
      partnerId: partner._id,
      status: 'accepted',
    });
    if (existingPartnerActive) {
      return res.status(400).json({
        success: false,
        detail: 'You are already connected to a partner. Each partner can connect to only one girl.',
      });
    }

    // Check if partner already has a pending request
    const existingPartnerPending = await PartnerConnection.findOne({
      partnerId: partner._id,
      status: 'pending',
    });
    if (existingPartnerPending) {
      return res.status(400).json({
        success: false,
        detail: 'You already have a pending connection request. Please wait for her response.',
      });
    }

    const clean = identifier.trim();
    const isEmail = clean.includes('@');

    const girl = await User.findOne(
      isEmail
        ? { email: clean.toLowerCase(), role: { $ne: 'partner' } }
        : { connectionCode: clean.toUpperCase(), role: { $ne: 'partner' } }
    );

    if (!girl) {
      return res.status(404).json({
        success: false,
        detail: 'No matching account found. Please double-check the connection code or email.',
      });
    }

    if (String(girl._id) === String(partner._id)) {
      return res.status(400).json({
        success: false,
        detail: 'You cannot send a connection request to yourself.',
      });
    }

    // Check if girl already has an active partner
    const existingGirlActive = await PartnerConnection.findOne({
      girlId: girl._id,
      status: 'accepted',
    });
    if (existingGirlActive) {
      return res.status(400).json({
        success: false,
        detail: 'This user already has an active BaiBond partner connection.',
      });
    }

    const connection = await PartnerConnection.create({
      girlId: girl._id,
      partnerId: partner._id,
      status: 'pending',
      permissions: {
        shareCycle: false,
        sharePeriodDate: false,
        shareMood: false,
        shareAIHints: false,
      },
    });

    // Notify the girl in her notification/BaiBond area
    await PartnerNotification.create({
      recipientId: girl._id,
      connectionId: connection._id,
      type: 'connection_request',
      title: 'New BaiBond Connection Request',
      message: `${partner.name} wants to connect with you on BaiBond.`,
      suggestedAction: 'Open BaiBond settings to accept or decline.',
    });

    res.status(201).json({
      success: true,
      message: 'Connection request sent! Waiting for her acceptance.',
      connection: {
        id: connection._id,
        status: connection.status,
        girlName: girl.name,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        detail: 'A connection or pending request already exists.',
      });
    }
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to send connection request.',
    });
  }
};

/**
 * Girl: Accept a pending connection request (atomic safeguard against concurrent accepts)
 * POST /api/v1/baibond/accept/:connectionId
 */
exports.acceptConnectionRequest = async (req, res) => {
  try {
    const girl = await getVerifiedUser(req.user.id);
    if (girl.role !== 'girl') {
      return res.status(403).json({
        success: false,
        detail: 'Only girl accounts can accept connection requests.',
      });
    }

    const { connectionId } = req.params;

    // Ensure girl does not already have an active connection
    const existingActive = await PartnerConnection.findOne({
      girlId: girl._id,
      status: 'accepted',
    });
    if (existingActive) {
      return res.status(400).json({
        success: false,
        detail: 'You already have an active partner. Disconnect first before accepting another.',
      });
    }

    const pending = await PartnerConnection.findOne({
      _id: connectionId,
      girlId: girl._id,
      status: 'pending',
    });

    if (!pending) {
      return res.status(404).json({
        success: false,
        detail: 'Pending connection request not found.',
      });
    }

    // Ensure the partner hasn't been accepted elsewhere simultaneously
    const partnerAlreadyActive = await PartnerConnection.findOne({
      partnerId: pending.partnerId,
      status: 'accepted',
    });
    if (partnerAlreadyActive) {
      return res.status(409).json({
        success: false,
        detail: 'This partner is already connected to another account.',
      });
    }

    // Atomic transition pending -> accepted
    const accepted = await PartnerConnection.findOneAndUpdate(
      { _id: connectionId, girlId: girl._id, status: 'pending' },
      {
        $set: {
          status: 'accepted',
          connectedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    ).populate('partnerId', 'name email');

    if (!accepted) {
      return res.status(409).json({
        success: false,
        detail: 'Connection request was already processed.',
      });
    }

    // Reject any other pending requests for this girl or partner
    await PartnerConnection.updateMany(
      {
        _id: { $ne: accepted._id },
        $or: [{ girlId: girl._id }, { partnerId: accepted.partnerId._id }],
        status: 'pending',
      },
      { $set: { status: 'rejected' } }
    );

    // Link partnerConnectionId on both User documents atomically
    await Promise.all([
      User.findByIdAndUpdate(girl._id, { $set: { partnerConnectionId: accepted._id } }),
      User.findByIdAndUpdate(accepted.partnerId._id, { $set: { partnerConnectionId: accepted._id } }),
    ]);

    // Send generic welcome notification to partner
    await PartnerNotification.create({
      recipientId: accepted.partnerId._id,
      connectionId: accepted._id,
      type: 'connection_accepted',
      title: 'BaiBond Connected! 💜',
      message: `You are now connected with ${girl.name} on BaiBond.`,
      suggestedAction: 'Visit your Partner Dashboard to see what she has chosen to share.',
    });

    res.status(200).json({
      success: true,
      message: `Connected with ${accepted.partnerId?.name || 'your partner'}! All sharing permissions start OFF until you enable them.`,
      connection: accepted,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        detail: 'An active partner connection already exists.',
      });
    }
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to accept connection request.',
    });
  }
};

/**
 * Girl: Reject a pending connection request
 * POST /api/v1/baibond/reject/:connectionId
 */
exports.rejectConnectionRequest = async (req, res) => {
  try {
    const girl = await getVerifiedUser(req.user.id);
    if (girl.role !== 'girl') {
      return res.status(403).json({
        success: false,
        detail: 'Only girl accounts can reject connection requests.',
      });
    }

    const { connectionId } = req.params;
    const rejected = await PartnerConnection.findOneAndUpdate(
      { _id: connectionId, girlId: girl._id, status: 'pending' },
      { $set: { status: 'rejected' } },
      { returnDocument: 'after' }
    );

    if (!rejected) {
      return res.status(404).json({
        success: false,
        detail: 'Pending connection request not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Connection request declined.',
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to reject connection request.',
    });
  }
};

/**
 * Girl or Partner: Disconnect active partner connection
 * POST /api/v1/baibond/disconnect
 */
exports.disconnectPartner = async (req, res) => {
  try {
    const user = await getVerifiedUser(req.user.id);

    const query =
      user.role === 'girl'
        ? { girlId: user._id, status: 'accepted' }
        : { partnerId: user._id, status: 'accepted' };

    const disconnected = await PartnerConnection.findOneAndUpdate(
      query,
      {
        $set: {
          status: 'disconnected',
          disconnectedAt: new Date(),
          'permissions.shareCycle': false,
          'permissions.sharePeriodDate': false,
          'permissions.shareMood': false,
          'permissions.shareAIHints': false,
        },
      },
      { returnDocument: 'after' }
    );

    if (!disconnected) {
      return res.status(404).json({
        success: false,
        detail: 'No active BaiBond connection found.',
      });
    }

    await Promise.all([
      User.findByIdAndUpdate(disconnected.girlId, { $set: { partnerConnectionId: null } }),
      User.findByIdAndUpdate(disconnected.partnerId, { $set: { partnerConnectionId: null } }),
    ]);

    res.status(200).json({
      success: true,
      message: 'BaiBond connection disconnected. Sharing has stopped immediately.',
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to disconnect partner.',
    });
  }
};

/**
 * Girl: Update sharing permissions independently
 * PUT /api/v1/baibond/permissions
 */
exports.updatePermissions = async (req, res) => {
  try {
    const girl = await getVerifiedUser(req.user.id);
    if (girl.role !== 'girl') {
      return res.status(403).json({
        success: false,
        detail: 'Only girl accounts can update sharing permissions.',
      });
    }

    const { shareCycle, sharePeriodDate, shareMood, shareAIHints } = req.body;

    const updateFields = {};
    if (typeof shareCycle === 'boolean') updateFields['permissions.shareCycle'] = shareCycle;
    if (typeof sharePeriodDate === 'boolean') updateFields['permissions.sharePeriodDate'] = sharePeriodDate;
    if (typeof shareMood === 'boolean') updateFields['permissions.shareMood'] = shareMood;
    if (typeof shareAIHints === 'boolean') updateFields['permissions.shareAIHints'] = shareAIHints;

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({
        success: false,
        detail: 'No valid permission flags provided.',
      });
    }

    const updated = await PartnerConnection.findOneAndUpdate(
      { girlId: girl._id, status: 'accepted' },
      { $set: updateFields },
      { returnDocument: 'after' }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        detail: 'No active BaiBond connection found.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Sharing permissions updated.',
      permissions: updated.permissions,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to update sharing permissions.',
    });
  }
};

/**
 * Partner: Fetch shared cycle & emotional wellbeing dashboard data
 * Strictly enforces authorization & permissions on backend.
 * GET /api/v1/baibond/partner-dashboard
 */
exports.getPartnerDashboard = async (req, res) => {
  try {
    const partner = await getVerifiedUser(req.user.id);
    if (partner.role !== 'partner') {
      return res.status(403).json({
        success: false,
        detail: 'Only partner accounts can access the Partner Dashboard.',
      });
    }

    const activeConnection = await PartnerConnection.findOne({
      partnerId: partner._id,
      status: 'accepted',
    });

    if (!activeConnection) {
      const pendingRequest = await PartnerConnection.findOne({
        partnerId: partner._id,
        status: 'pending',
      }).populate('girlId', 'name');

      const unreadCount = await PartnerNotification.countDocuments({
        recipientId: partner._id,
        readAt: null,
      });

      return res.status(200).json({
        success: true,
        connected: false,
        pendingRequest: pendingRequest
          ? {
              id: pendingRequest._id,
              status: pendingRequest.status,
              girlName: pendingRequest.girlId?.name || 'Your partner',
              createdAt: pendingRequest.createdAt,
            }
          : null,
        unreadNotificationCount: unreadCount,
      });
    }

    // Fetch girl profile WITHOUT private diaryMessages, healthChatMessages, or private notes
    const girl = await User.findById(activeConnection.girlId).select('name questionnaire');
    if (!girl) {
      return res.status(404).json({
        success: false,
        detail: 'Connected account could not be found.',
      });
    }

    // Sync any non-spammy cycle phase / upcoming period notifications
    await syncCycleNotificationsForPartner(girl, activeConnection);

    // 1. Shared Cycle Info (strictly filtered by shareCycle & sharePeriodDate)
    const herCycle = calculateSharedCycleInfo(
      girl.questionnaire || {},
      activeConnection.permissions || {}
    );

    // 2. Shared Emotional Wellbeing (strictly filtered by shareMood & shareAIHints)
    let moodSummary = { shared: false };
    if (activeConnection.permissions?.shareMood) {
      const latestMood = await MoodLog.findOne({ user: girl._id })
        .sort({ date: -1 })
        .select('date label emoji color textColor'); // NEVER select 'note'!

      moodSummary = latestMood
        ? {
            shared: true,
            hasMood: true,
            label: latestMood.label,
            emoji: latestMood.emoji,
            date: latestMood.date,
          }
        : {
            shared: true,
            hasMood: false,
          };
    }

    let aiHints = { shared: false, items: [] };
    if (activeConnection.permissions?.shareAIHints) {
      const recentHints = await PartnerNotification.find({
        recipientId: partner._id,
        connectionId: activeConnection._id,
        type: { $in: ['emotional_wellbeing_hint', 'care_suggestion'] },
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('type title message suggestedAction createdAt');

      aiHints = {
        shared: true,
        items: recentHints,
      };
    }

    const supportSuggestions = getPartnerSupportSuggestions(herCycle);

    const unreadNotificationCount = await PartnerNotification.countDocuments({
      recipientId: partner._id,
      readAt: null,
    });

    res.status(200).json({
      success: true,
      connected: true,
      connection: {
        id: activeConnection._id,
        connectedAt: activeConnection.connectedAt,
        permissions: activeConnection.permissions,
        girlName: girl.name,
      },
      herCycle,
      herEmotionalWellbeing: {
        moodSummary,
        aiHints,
      },
      supportSuggestions,
      unreadNotificationCount,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to load Partner Dashboard.',
    });
  }
};

/**
 * Fetch notifications for the authenticated user (Partner or Girl)
 * GET /api/v1/baibond/notifications
 */
exports.getNotifications = async (req, res) => {
  try {
    const user = await getVerifiedUser(req.user.id);

    const notifications = await PartnerNotification.find({ recipientId: user._id })
      .sort({ createdAt: -1 })
      .limit(30);

    const unreadCount = notifications.filter((n) => !n.readAt).length;

    res.status(200).json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to load notifications.',
    });
  }
};

/**
 * Mark a single notification as read (ownership enforced on backend)
 * PATCH /api/v1/baibond/notifications/:notificationId/read
 */
exports.markNotificationRead = async (req, res) => {
  try {
    const user = await getVerifiedUser(req.user.id);
    const { notificationId } = req.params;

    const updated = await PartnerNotification.findOneAndUpdate(
      { _id: notificationId, recipientId: user._id },
      { $set: { readAt: new Date() } },
      { returnDocument: 'after' }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        detail: 'Notification not found.',
      });
    }

    res.status(200).json({
      success: true,
      notification: updated,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to mark notification as read.',
    });
  }
};

/**
 * Mark all notifications as read
 * PATCH /api/v1/baibond/notifications/read-all
 */
exports.markAllNotificationsRead = async (req, res) => {
  try {
    const user = await getVerifiedUser(req.user.id);

    await PartnerNotification.updateMany(
      { recipientId: user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to mark notifications as read.',
    });
  }
};

/**
 * Girl: Review stored AI-generated insights
 * GET /api/v1/baibond/insights
 */
exports.getGirlInsights = async (req, res) => {
  try {
    const girl = await getVerifiedUser(req.user.id);
    if (girl.role !== 'girl') {
      return res.status(403).json({
        success: false,
        detail: 'Only girl accounts can review BaiBond insights.',
      });
    }

    const insights = await BaiBondInsight.find({ girlId: girl._id })
      .sort({ createdAt: -1 })
      .limit(20);

    res.status(200).json({
      success: true,
      insights,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to fetch BaiBond insights.',
    });
  }
};

/**
 * Girl: Revoke a shared insight (marks revoked & deletes partner notification)
 * POST /api/v1/baibond/insights/:insightId/revoke
 */
exports.revokeGirlInsight = async (req, res) => {
  try {
    const girl = await getVerifiedUser(req.user.id);
    if (girl.role !== 'girl') {
      return res.status(403).json({
        success: false,
        detail: 'Only girl accounts can revoke shared insights.',
      });
    }

    const { insightId } = req.params;
    const insight = await BaiBondInsight.findOne({
      _id: insightId,
      girlId: girl._id,
    });

    if (!insight) {
      return res.status(404).json({
        success: false,
        detail: 'Insight not found.',
      });
    }

    if (insight.notificationId) {
      await PartnerNotification.findByIdAndDelete(insight.notificationId);
    }

    const updated = await BaiBondInsight.findByIdAndUpdate(
      insight._id,
      {
        $set: {
          status: 'revoked',
          revokedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    );

    res.status(200).json({
      success: true,
      message: 'Insight revoked and removed from partner view.',
      insight: updated,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      detail: error.message || 'Failed to revoke insight.',
    });
  }
};
