const { SolverProfile, User, SupportTicket } = require('../models');
const { Op } = require('sequelize');

// Get all solvers with their profiles and current load
exports.listSolvers = async (req, res) => {
  try {
    const { isActive, availabilityStatus, autoAssignEnabled, sort = 'priority', order = 'DESC' } = req.query;
    
    const where = {};
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (availabilityStatus) where.availabilityStatus = availabilityStatus;
    if (autoAssignEnabled !== undefined) where.autoAssignEnabled = autoAssignEnabled === 'true';
    
    const solvers = await SolverProfile.findAll({
      where,
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'name', 'email', 'username', 'role', 'createdAt'],
        required: true
      }],
      order: [[sort, order]]
    });
    
    // Calculate actual current load from open tickets
    const solversWithLoad = await Promise.all(
      solvers.map(async (solver) => {
        const openTicketsCount = await SupportTicket.count({
          where: {
            solverId: solver.userId,
            status: { [Op.in]: ['open', 'in_progress', 'pending'] }
          }
        });
        
        // Update if different
        if (solver.currentLoad !== openTicketsCount) {
          await solver.update({ currentLoad: openTicketsCount });
        }
        
        return {
          ...solver.toJSON(),
          currentLoad: openTicketsCount,
          utilization: solver.maxCapacity > 0 ? (openTicketsCount / solver.maxCapacity * 100).toFixed(1) : 0
        };
      })
    );
    
    res.json({
      success: true,
      data: solversWithLoad
    });
  } catch (error) {
    console.error('Error listing solvers:', error);
    res.status(500).json({ error: error.message || 'Failed to list solvers' });
  }
};

// Get single solver profile
exports.getSolver = async (req, res) => {
  try {
    const { id } = req.params;
    
    const solver = await SolverProfile.findOne({
      where: { userId: id },
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'name', 'email', 'username', 'role', 'createdAt']
      }]
    });
    
    if (!solver) {
      return res.status(404).json({ error: 'Solver profile not found' });
    }
    
    // Get assigned tickets
    const assignedTickets = await SupportTicket.findAll({
      where: {
        solverId: id,
        status: { [Op.in]: ['open', 'in_progress', 'pending'] }
      },
      attributes: ['id', 'ticketNumber', 'ticketName', 'priority', 'status', 'createdAt'],
      limit: 10,
      order: [['createdAt', 'DESC']]
    });
    
    res.json({
      success: true,
      data: {
        ...solver.toJSON(),
        assignedTickets
      }
    });
  } catch (error) {
    console.error('Error getting solver:', error);
    res.status(500).json({ error: error.message || 'Failed to get solver' });
  }
};

// Create or update solver profile
exports.createOrUpdateSolver = async (req, res) => {
  try {
    const { userId } = req.params;
    const {
      skills,
      specializations,
      maxCapacity,
      isActive,
      availabilityStatus,
      autoAssignEnabled,
      assignmentRule,
      priority,
      workingHours,
      metadata
    } = req.body;
    
    // Check if user exists
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Check if user is admin
    if (user.role !== 'admin') {
      return res.status(400).json({ error: 'Only admin users can be solvers' });
    }
    
    const [solver, created] = await SolverProfile.findOrCreate({
      where: { userId },
      defaults: {
        skills: skills || [],
        specializations: specializations || [],
        maxCapacity: maxCapacity || 10,
        isActive: isActive !== undefined ? isActive : true,
        availabilityStatus: availabilityStatus || 'offline',
        autoAssignEnabled: autoAssignEnabled !== undefined ? autoAssignEnabled : true,
        assignmentRule: assignmentRule || 'load_based',
        priority: priority || 0,
        workingHours,
        metadata: metadata || {}
      }
    });
    
    if (!created) {
      // Update existing
      const updates = {};
      if (skills !== undefined) updates.skills = skills;
      if (specializations !== undefined) updates.specializations = specializations;
      if (maxCapacity !== undefined) updates.maxCapacity = maxCapacity;
      if (isActive !== undefined) updates.isActive = isActive;
      if (availabilityStatus !== undefined) updates.availabilityStatus = availabilityStatus;
      if (autoAssignEnabled !== undefined) updates.autoAssignEnabled = autoAssignEnabled;
      if (assignmentRule !== undefined) updates.assignmentRule = assignmentRule;
      if (priority !== undefined) updates.priority = priority;
      if (workingHours !== undefined) updates.workingHours = workingHours;
      if (metadata !== undefined) updates.metadata = metadata;
      
      await solver.update(updates);
    }
    
    // Reload with user
    await solver.reload({
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'username', 'role'] }]
    });
    
    // Emit WebSocket event
    if (req.io) {
      req.io.emit('support:solver:updated', { solver });
    }
    
    res.status(created ? 201 : 200).json({
      success: true,
      message: created ? 'Solver profile created successfully' : 'Solver profile updated successfully',
      data: solver
    });
  } catch (error) {
    console.error('Error creating/updating solver:', error);
    res.status(500).json({ error: error.message || 'Failed to create/update solver' });
  }
};

// Update solver availability status (for presence tracking)
exports.updateAvailability = async (req, res) => {
  try {
    const { userId } = req.params;
    const { availabilityStatus } = req.body;
    
    const validStatuses = ['online', 'away', 'busy', 'offline'];
    if (!validStatuses.includes(availabilityStatus)) {
      return res.status(400).json({ error: 'Invalid availability status' });
    }
    
    const solver = await SolverProfile.findOne({ where: { userId } });
    
    if (!solver) {
      return res.status(404).json({ error: 'Solver profile not found' });
    }
    
    await solver.update({
      availabilityStatus,
      lastSeenAt: new Date()
    });
    
    // Emit WebSocket event for real-time presence
    if (req.io) {
      req.io.emit('support:solver:presence', {
        userId,
        availabilityStatus,
        lastSeenAt: solver.lastSeenAt
      });
    }
    
    res.json({
      success: true,
      message: 'Availability updated successfully',
      data: { availabilityStatus, lastSeenAt: solver.lastSeenAt }
    });
  } catch (error) {
    console.error('Error updating availability:', error);
    res.status(500).json({ error: error.message || 'Failed to update availability' });
  }
};

// Get solver statistics
exports.getSolverStats = async (req, res) => {
  try {
    const { userId } = req.params;
    const { period = '30' } = req.query; // days
    
    const solver = await SolverProfile.findOne({ where: { userId } });
    
    if (!solver) {
      return res.status(404).json({ error: 'Solver profile not found' });
    }
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));
    
    // Get tickets statistics
    const totalTickets = await SupportTicket.count({
      where: {
        solverId: userId,
        createdAt: { [Op.gte]: startDate }
      }
    });
    
    const resolvedTickets = await SupportTicket.count({
      where: {
        solverId: userId,
        status: 'closed',
        createdAt: { [Op.gte]: startDate }
      }
    });
    
    const openTickets = await SupportTicket.count({
      where: {
        solverId: userId,
        status: { [Op.in]: ['open', 'in_progress', 'pending'] }
      }
    });
    
    // Calculate resolution rate
    const resolutionRate = totalTickets > 0 ? (resolvedTickets / totalTickets * 100).toFixed(1) : 0;
    
    res.json({
      success: true,
      data: {
        userId,
        period: parseInt(period),
        totalTickets,
        resolvedTickets,
        openTickets,
        resolutionRate: parseFloat(resolutionRate),
        responseTimeAvg: solver.responseTimeAvg,
        resolutionTimeAvg: solver.resolutionTimeAvg,
        ticketsResolved: solver.ticketsResolved,
        customerSatisfaction: parseFloat(solver.customerSatisfaction),
        currentLoad: solver.currentLoad,
        maxCapacity: solver.maxCapacity,
        utilization: solver.maxCapacity > 0 ? (solver.currentLoad / solver.maxCapacity * 100).toFixed(1) : 0
      }
    });
  } catch (error) {
    console.error('Error getting solver stats:', error);
    res.status(500).json({ error: error.message || 'Failed to get solver stats' });
  }
};

// Deactivate solver
exports.deactivateSolver = async (req, res) => {
  try {
    const { userId } = req.params;
    
    const solver = await SolverProfile.findOne({ where: { userId } });
    
    if (!solver) {
      return res.status(404).json({ error: 'Solver profile not found' });
    }
    
    await solver.update({
      isActive: false,
      availabilityStatus: 'offline',
      autoAssignEnabled: false
    });
    
    // Emit WebSocket event
    if (req.io) {
      req.io.emit('support:solver:deactivated', { userId });
    }
    
    res.json({
      success: true,
      message: 'Solver deactivated successfully'
    });
  } catch (error) {
    console.error('Error deactivating solver:', error);
    res.status(500).json({ error: error.message || 'Failed to deactivate solver' });
  }
};

// Auto-assign ticket to best available solver
exports.autoAssignTicket = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { serviceId, priority } = req.body;
    
    // Get all active solvers with auto-assign enabled
    const solvers = await SolverProfile.findAll({
      where: {
        isActive: true,
        autoAssignEnabled: true,
        availabilityStatus: { [Op.in]: ['online', 'away'] }
      },
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'name', 'email']
      }],
      order: [['priority', 'DESC']]
    });
    
    if (solvers.length === 0) {
      return res.status(404).json({ error: 'No available solvers for auto-assignment' });
    }
    
    // Filter by specialization if service provided
    let eligibleSolvers = solvers;
    if (serviceId) {
      eligibleSolvers = solvers.filter(s =>
        s.specializations.length === 0 || s.specializations.includes(serviceId)
      );
    }
    
    if (eligibleSolvers.length === 0) {
      eligibleSolvers = solvers; // Fallback to all if no specialist found
    }
    
    // Select based on assignment rule
    let selectedSolver;
    const firstSolver = eligibleSolvers[0];
    
    switch (firstSolver.assignmentRule) {
      case 'load_based':
        // Find solver with lowest load
        selectedSolver = eligibleSolvers.reduce((min, solver) =>
          solver.currentLoad < min.currentLoad ? solver : min
        );
        break;
        
      case 'round_robin':
        // Simple: pick first available (can be enhanced with rotation tracking)
        selectedSolver = eligibleSolvers[0];
        break;
        
      case 'skill_match':
        // Priority to specialists, then lowest load
        const specialists = eligibleSolvers.filter(s =>
          s.specializations.includes(serviceId)
        );
        if (specialists.length > 0) {
          selectedSolver = specialists.reduce((min, solver) =>
            solver.currentLoad < min.currentLoad ? solver : min
          );
        } else {
          selectedSolver = eligibleSolvers[0];
        }
        break;
        
      default:
        selectedSolver = eligibleSolvers[0];
    }
    
    // Update ticket
    const ticket = await SupportTicket.findByPk(ticketId);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    
    await ticket.update({ solverId: selectedSolver.userId });
    
    // Update solver load
    await selectedSolver.increment('currentLoad');
    
    // Emit WebSocket event
    if (req.io) {
      req.io.emit('support:ticket:assigned', {
        ticketId,
        solverId: selectedSolver.userId,
        solverName: selectedSolver.user.name
      });
    }
    
    res.json({
      success: true,
      message: 'Ticket auto-assigned successfully',
      data: {
        ticketId,
        solver: selectedSolver.user,
        assignmentRule: selectedSolver.assignmentRule
      }
    });
  } catch (error) {
    console.error('Error auto-assigning ticket:', error);
    res.status(500).json({ error: error.message || 'Failed to auto-assign ticket' });
  }
};
