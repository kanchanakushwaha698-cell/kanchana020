const express = require('express');
const router = express.Router();
const solverSubmissionController = require('../controllers/solverSubmissionController');
const { authenticateToken, requireAdmin } = require('../middlewares/auth');

// Public endpoint - submit solver form
router.post('/submissions', solverSubmissionController.submitSolverRequest);

// Admin-only endpoints
router.get('/submissions', authenticateToken, requireAdmin, solverSubmissionController.listSubmissions);
router.get('/submissions/:id', authenticateToken, requireAdmin, solverSubmissionController.getSubmission);
router.patch('/submissions/:id', authenticateToken, requireAdmin, solverSubmissionController.updateSubmission);
router.delete('/submissions/:id', authenticateToken, requireAdmin, solverSubmissionController.deleteSubmission);

module.exports = router;
