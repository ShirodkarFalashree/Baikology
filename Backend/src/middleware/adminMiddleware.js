
const User = require('../models/User');

module.exports = async function adminMiddleware(req, res, next) {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        detail: 'Authentication required.',
      });
    }

    const user = await User.findById(req.user.id).select('role');

    if (!user) {
      return res.status(401).json({
        success: false,
        detail: 'User account not found.',
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        detail: 'Access denied. Admin privileges required.',
      });
    }

    next();
  } catch (error) {
    console.error('Admin authorization error:', error);

    return res.status(500).json({
      success: false,
      detail: 'Unable to verify admin permissions.',
    });
  }
};
