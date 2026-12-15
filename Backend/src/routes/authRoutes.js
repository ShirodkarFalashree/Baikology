
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const pregnancyController = require('../controllers/pregnancyController');

// Public authentication routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.post('/google', authController.googleLogin);
router.patch(
  '/google/complete-profile',
  authMiddleware,
  authController.completeGoogleProfile
);
// Protected user route
router.get('/me', authMiddleware, authController.getMe);
router.post('/questionnaire', authMiddleware, authController.saveQuestionnaire);
router.post('/period-start', authMiddleware, authController.updatePeriodStartDate);
router.post('/mood', authMiddleware, authController.saveMoodLog);
router.get('/mood', authMiddleware, authController.getMoodLogs);
router.get('/diary', authMiddleware, authController.getDiaryMessages);
router.post('/diary', authMiddleware, authController.saveDiaryMessage);
router.post('/diary/chat', authMiddleware, authController.chatWithGemini);
router.delete('/diary', authMiddleware, authController.clearDiaryMessages);
router.get('/pregnancy-profile', authMiddleware, pregnancyController.getPregnancyProfile);

router.post('/pregnancy-profile', authMiddleware, pregnancyController.savePregnancyProfile);
router.post(
  '/pregnancy-wellness',
  authMiddleware,
  pregnancyController.saveWellnessLog
);

router.get(
  '/pregnancy-wellness',
  authMiddleware,
  pregnancyController.getWellnessLogs
);

module.exports = router;