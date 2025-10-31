const express = require('express');
const router = express.Router();
const solverController = require('../controllers/solverController');
const { authenticateToken, requireAdmin } = require('../middlewares/auth');

// All endpoints require admin authentication
router.use(authenticateToken);
router.use(requireAdmin);

// Solver management
router.get('/solvers', solverController.listSolvers);
router.get('/solvers/:id', solverController.getSolver);
router.post('/solvers/:userId', solverController.createOrUpdateSolver);
router.patch('/solvers/:userId/availability', solverController.updateAvailability);
router.get('/solvers/:userId/stats', solverController.getSolverStats);
router.post('/solvers/:userId/deactivate', solverController.deactivateSolver);

// Auto-assignment
router.post('/tickets/:ticketId/auto-assign', solverController.autoAssignTicket);

module.exports = router;
