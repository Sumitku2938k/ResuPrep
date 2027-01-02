const express = require('express');
const router = express.Router();

const {
  getCategories,
  startAssessment,
  submitAssessment,
  getAssessmentHistory,
  getAssessmentResult,
  deleteAssessmentHistory,
  getAssessmentAnalytics,
  getAssessmentRecommendations,
} = require('../controllers/assessment.controller');

const { protect, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  assessmentIdParamSchema,
  startAssessmentSchema,
  submitAssessmentSchema,
  assessmentHistoryQuerySchema,
} = require('../validators/schemas');

// Static routes declared strictly before parameterized routes
router.get('/categories', optionalAuth, getCategories);
router.post('/start', protect, validate(startAssessmentSchema, 'body'), startAssessment);
router.get('/history', protect, validate(assessmentHistoryQuerySchema, 'query'), getAssessmentHistory);
router.get('/history/:id', protect, validate(assessmentIdParamSchema, 'params'), getAssessmentResult);
router.delete('/history/:id', protect, validate(assessmentIdParamSchema, 'params'), deleteAssessmentHistory);
router.get('/analytics', protect, getAssessmentAnalytics);
router.get('/recommendations', protect, getAssessmentRecommendations);
router.post(
  '/:id/submit',
  protect,
  validate(assessmentIdParamSchema, 'params'),
  validate(submitAssessmentSchema, 'body'),
  submitAssessment
);

module.exports = router;
