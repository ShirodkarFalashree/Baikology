
const User = require('../models/User');

exports.getOverview = async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [
      totalUsers,
      girls,
      partners,
      admins,
      onboardingCompleted,
      onboardingPending,
      recentRegistrations,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'girl' }),
      User.countDocuments({ role: 'partner' }),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ isOnboardingCompleted: true }),
      User.countDocuments({ isOnboardingCompleted: false }),
      User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalUsers,
        girls,
        partners,
        admins,
        onboardingCompleted,
        onboardingPending,
        recentRegistrations,
      },
    });
  } catch (error) {
    console.error('Admin overview error:', error);

    return res.status(500).json({
      success: false,
      detail: 'Failed to fetch admin overview.',
    });
  }
};
