const express = require('express');
const router = express.Router();
const supportController = require('../controllers/supportController');
const supportEnhancedController = require('../controllers/supportEnhancedController');
const supportCategoryController = require('../controllers/supportCategoryController');
const {
  validateSupportTicket,
  validateSupportTicketUpdate,
  validateSupportQuery
} = require('../middlewares/validation');
const {
  authenticateToken,
  authorizeRole,
  optionalAuth
} = require('../middlewares/auth');

// Public endpoint to submit a support ticket (authentication optional)
router.post(
  '/tickets',
  optionalAuth,
  validateSupportTicket,
  supportController.createTicket
);

// Admin endpoints
router.get(
  '/tickets',
  authenticateToken,
  authorizeRole('admin'),
  validateSupportQuery,
  supportController.listTickets
);

router.get(
  '/tickets/:id',
  authenticateToken,
  authorizeRole('admin'),
  supportController.getTicket
);

router.put(
  '/tickets/:id',
  authenticateToken,
  authorizeRole('admin'),
  validateSupportTicketUpdate,
  supportController.updateTicket
);

router.delete(
  '/tickets/:id',
  authenticateToken,
  authorizeRole('admin'),
  supportController.deleteTicket
);

// Enhanced ticket management endpoints
// Bulk operations
router.post(
  '/tickets/bulk/update',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.bulkUpdateTickets
);

router.post(
  '/tickets/bulk/delete',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.bulkDeleteTickets
);

// Ticket details with full context
router.get(
  '/tickets/:id/details',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.getTicketDetails
);

// Ticket name management
router.patch(
  '/tickets/:id/name',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.updateTicketName
);

// Ticket messages (conversation thread)
router.get(
  '/tickets/:id/messages',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.getTicketMessages
);

router.post(
  '/tickets/:id/messages',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.addTicketMessage
);

// Ticket audit log
router.get(
  '/tickets/:id/audit',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.getTicketAuditLog
);

// Solver (agent) management
router.get(
  '/solvers',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.getAvailableSolvers
);

router.patch(
  '/tickets/:id/solver',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.assignSolver
);

// Category management
router.patch(
  '/tickets/:id/category',
  authenticateToken,
  authorizeRole('admin'),
  supportEnhancedController.assignCategory
);

// Support categories CRUD
router.get(
  '/categories',
  supportCategoryController.getCategories
);

router.get(
  '/categories/all',
  authenticateToken,
  authorizeRole('admin'),
  supportCategoryController.getAllCategories
);

router.get(
  '/categories/:id',
  supportCategoryController.getCategoryById
);

router.post(
  '/categories',
  authenticateToken,
  authorizeRole('admin'),
  supportCategoryController.createCategory
);

router.put(
  '/categories/:id',
  authenticateToken,
  authorizeRole('admin'),
  supportCategoryController.updateCategory
);

router.delete(
  '/categories/:id',
  authenticateToken,
  authorizeRole('admin'),
  supportCategoryController.deleteCategory
);

router.post(
  '/categories/reorder',
  authenticateToken,
  authorizeRole('admin'),
  supportCategoryController.reorderCategories
);

module.exports = router;
