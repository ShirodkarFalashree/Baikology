const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const baibondController = require('../controllers/baibondController');

// Girl endpoints
router.get('/status', authMiddleware, baibondController.getGirlBaiBondStatus);
router.post('/accept/:connectionId', authMiddleware, baibondController.acceptConnectionRequest);
router.post('/reject/:connectionId', authMiddleware, baibondController.rejectConnectionRequest);
router.put('/permissions', authMiddleware, baibondController.updatePermissions);
router.get('/insights', authMiddleware, baibondController.getGirlInsights);
router.post('/insights/:insightId/revoke', authMiddleware, baibondController.revokeGirlInsight);

// Partner endpoints
router.post('/request', authMiddleware, baibondController.sendConnectionRequest);
router.get('/partner-dashboard', authMiddleware, baibondController.getPartnerDashboard);

// Shared connection & notification endpoints (ownership enforced per user)
router.post('/disconnect', authMiddleware, baibondController.disconnectPartner);
router.get('/notifications', authMiddleware, baibondController.getNotifications);
router.patch('/notifications/read-all', authMiddleware, baibondController.markAllNotificationsRead);
router.patch('/notifications/:notificationId/read', authMiddleware, baibondController.markNotificationRead);

module.exports = router;
