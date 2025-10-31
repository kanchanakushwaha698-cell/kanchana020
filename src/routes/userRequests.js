const express = require('express');
const router = express.Router();
const userRequestController = require('../controllers/userRequestController');
const { authenticateToken, requireAdmin } = require('../middlewares/auth');

// Public endpoint - submit support request
router.post('/requests', userRequestController.submitRequest);

// Admin-only endpoints
router.get('/requests', authenticateToken, requireAdmin, userRequestController.listRequests);
router.get('/requests/:id', authenticateToken, requireAdmin, userRequestController.getRequest);
router.patch('/requests/:id', authenticateToken, requireAdmin, userRequestController.updateRequest);
router.post('/requests/:id/convert', authenticateToken, requireAdmin, userRequestController.convertToTicket);
router.post('/requests/bulk', authenticateToken, requireAdmin, userRequestController.bulkUpdateRequests);
router.delete('/requests/:id', authenticateToken, requireAdmin, userRequestController.deleteRequest);

module.exports = router;
