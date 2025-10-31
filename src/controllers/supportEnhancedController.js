// supportEnhancedController.js - Enhanced support ticket features
const { SupportTicket, TicketMessage, TicketAuditLog, User, SupportCategory } = require('../models');
const { Op } = require('sequelize');

// Helper function to create audit log entry
const createAuditLog = async (ticketId, actorId, actorType, action, field, oldValue, newValue, metadata = {}, ipAddress = null) => {
  try {
    await TicketAuditLog.create({
      ticketId,
      actorId,
      actorType,
      action,
      field,
      oldValue: oldValue ? JSON.stringify(oldValue) : null,
      newValue: newValue ? JSON.stringify(newValue) : null,
      metadata,
      ipAddress
    });
  } catch (error) {
    console.error('Failed to create audit log:', error);
  }
};

// Bulk update tickets
exports.bulkUpdateTickets = async (req, res) => {
  try {
    const { ticketIds, updates } = req.body;

    if (!Array.isArray(ticketIds) || ticketIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'ticketIds must be a non-empty array'
      });
    }

    if (!updates || Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No updates provided'
      });
    }

    const allowedFields = ['status', 'priority', 'solverId', 'serviceId', 'tags'];
    const updateData = {};
    
    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        updateData[key] = updates[key];
      }
    });

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    // Get current ticket states for audit
    const tickets = await SupportTicket.findAll({
      where: { id: { [Op.in]: ticketIds } }
    });

    // Perform bulk update
    await SupportTicket.update(updateData, {
      where: { id: { [Op.in]: ticketIds } }
    });

    // Create audit logs for each ticket
    const auditPromises = tickets.map(ticket => {
      const auditLogs = [];
      Object.keys(updateData).forEach(field => {
        if (ticket[field] !== updateData[field]) {
          auditLogs.push(
            createAuditLog(
              ticket.id,
              req.user.id,
              'admin',
              'bulk_update',
              field,
              ticket[field],
              updateData[field],
              { bulkOperationSize: ticketIds.length },
              req.ip
            )
          );
        }
      });
      return Promise.all(auditLogs);
    });

    await Promise.all(auditPromises);

    // Emit WebSocket event
    req.io?.to('admin:support').emit('support:tickets:bulk-updated', {
      ticketIds,
      updates: updateData
    });

    res.json({
      success: true,
      message: `Successfully updated ${ticketIds.length} ticket(s)`,
      count: ticketIds.length
    });
  } catch (error) {
    console.error('Error in bulk update:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform bulk update',
      error: error.message
    });
  }
};

// Bulk delete tickets
exports.bulkDeleteTickets = async (req, res) => {
  try {
    const { ticketIds } = req.body;

    if (!Array.isArray(ticketIds) || ticketIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'ticketIds must be a non-empty array'
      });
    }

    const deletedCount = await SupportTicket.destroy({
      where: { id: { [Op.in]: ticketIds } }
    });

    // Emit WebSocket event
    req.io?.to('admin:support').emit('support:tickets:bulk-deleted', {
      ticketIds
    });

    res.json({
      success: true,
      message: `Successfully deleted ${deletedCount} ticket(s)`,
      count: deletedCount
    });
  } catch (error) {
    console.error('Error in bulk delete:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform bulk delete',
      error: error.message
    });
  }
};

// Update ticket name
exports.updateTicketName = async (req, res) => {
  try {
    const { id } = req.params;
    const { ticketName } = req.body;

    if (!ticketName || !ticketName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Ticket name is required'
      });
    }

    const ticket = await SupportTicket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    const oldName = ticket.ticketName;
    ticket.ticketName = ticketName.trim();
    ticket.lastActivityAt = new Date();
    await ticket.save();

    // Create audit log
    await createAuditLog(
      ticket.id,
      req.user.id,
      'admin',
      'update_ticket_name',
      'ticketName',
      oldName,
      ticket.ticketName,
      {},
      req.ip
    );

    // Emit WebSocket event
    req.io?.to('admin:support').emit('support:ticket:name-updated', {
      ticketId: id,
      ticketName: ticket.ticketName
    });

    res.json({
      success: true,
      message: 'Ticket name updated successfully',
      data: { ticketName: ticket.ticketName }
    });
  } catch (error) {
    console.error('Error updating ticket name:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update ticket name',
      error: error.message
    });
  }
};

// Add message/reply to ticket
exports.addTicketMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { body, isInternal = false, attachments = [] } = req.body;

    if (!body || !body.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message body is required'
      });
    }

    const ticket = await SupportTicket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Create message
    const message = await TicketMessage.create({
      ticketId: id,
      authorType: 'admin',
      authorId: req.user.id,
      body: body.trim(),
      isInternal,
      attachments,
      metadata: {}
    });

    // Update ticket last activity
    ticket.lastActivityAt = new Date();
    
    // If it's a public reply, update status to waiting_on_user
    if (!isInternal && ticket.status === 'open') {
      ticket.status = 'waiting_on_user';
    }
    
    await ticket.save();

    // Create audit log
    await createAuditLog(
      ticket.id,
      req.user.id,
      'admin',
      isInternal ? 'add_internal_note' : 'add_reply',
      null,
      null,
      null,
      { messageLength: body.length, hasAttachments: attachments.length > 0 },
      req.ip
    );

    // Get message with author details
    const messageWithAuthor = await TicketMessage.findByPk(message.id, {
      include: [
        {
          model: User,
          as: 'author',
          attributes: ['id', 'name', 'email']
        }
      ]
    });

    // Emit WebSocket event
    req.io?.to('admin:support').emit('support:ticket:message-added', {
      ticketId: id,
      message: messageWithAuthor
    });

    res.status(201).json({
      success: true,
      message: isInternal ? 'Internal note added successfully' : 'Reply sent successfully',
      data: messageWithAuthor
    });
  } catch (error) {
    console.error('Error adding ticket message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add message',
      error: error.message
    });
  }
};

// Get ticket messages (conversation thread)
exports.getTicketMessages = async (req, res) => {
  try {
    const { id } = req.params;
    const includeInternal = req.query.includeInternal === 'true';

    const where = { ticketId: id };
    
    // Non-admins cannot see internal notes
    if (!includeInternal || req.user.role !== 'admin') {
      where.isInternal = false;
    }

    const messages = await TicketMessage.findAll({
      where,
      include: [
        {
          model: User,
          as: 'author',
          attributes: ['id', 'name', 'email']
        }
      ],
      order: [['createdAt', 'ASC']]
    });

    res.json({
      success: true,
      data: messages
    });
  } catch (error) {
    console.error('Error fetching ticket messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch messages',
      error: error.message
    });
  }
};

// Get ticket audit log
exports.getTicketAuditLog = async (req, res) => {
  try {
    const { id } = req.params;

    const auditLogs = await TicketAuditLog.findAll({
      where: { ticketId: id },
      include: [
        {
          model: User,
          as: 'actor',
          attributes: ['id', 'name', 'email']
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json({
      success: true,
      data: auditLogs
    });
  } catch (error) {
    console.error('Error fetching ticket audit log:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch audit log',
      error: error.message
    });
  }
};

// Get ticket with full details (messages, audit logs, category, solver)
exports.getTicketDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const ticket = await SupportTicket.findByPk(id, {
      include: [
        {
          model: User,
          as: 'requester',
          attributes: ['id', 'name', 'email']
        },
        {
          model: User,
          as: 'assignee',
          attributes: ['id', 'name', 'email']
        },
        {
          model: User,
          as: 'solver',
          attributes: ['id', 'name', 'email']
        },
        {
          model: User,
          as: 'updatedBy',
          attributes: ['id', 'name', 'email']
        },
        {
          model: SupportCategory,
          as: 'serviceCategory',
          attributes: ['id', 'name', 'icon', 'color', 'slaHours']
        },
        {
          model: TicketMessage,
          as: 'messages',
          where: req.user.role === 'admin' ? {} : { isInternal: false },
          required: false,
          include: [
            {
              model: User,
              as: 'author',
              attributes: ['id', 'name', 'email']
            }
          ],
          order: [['createdAt', 'ASC']]
        },
        {
          model: TicketAuditLog,
          as: 'auditLogs',
          required: false,
          include: [
            {
              model: User,
              as: 'actor',
              attributes: ['id', 'name', 'email']
            }
          ],
          limit: 50,
          order: [['createdAt', 'DESC']]
        }
      ]
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    res.json({
      success: true,
      data: ticket
    });
  } catch (error) {
    console.error('Error fetching ticket details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ticket details',
      error: error.message
    });
  }
};

// Get available solvers (agents/admins for assignment)
exports.getAvailableSolvers = async (req, res) => {
  try {
    const solvers = await User.findAll({
      where: {
        role: { [Op.in]: ['admin', 'agent'] },
        isActive: true
      },
      attributes: ['id', 'name', 'email', 'role'],
      order: [['name', 'ASC']]
    });

    res.json({
      success: true,
      data: solvers
    });
  } catch (error) {
    console.error('Error fetching available solvers:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch available solvers',
      error: error.message
    });
  }
};

// Assign solver to ticket
exports.assignSolver = async (req, res) => {
  try {
    const { id } = req.params;
    const { solverId } = req.body;

    const ticket = await SupportTicket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Validate solver
    if (solverId) {
      const solver = await User.findOne({
        where: {
          id: solverId,
          role: { [Op.in]: ['admin', 'agent'] },
          isActive: true
        }
      });

      if (!solver) {
        return res.status(404).json({
          success: false,
          message: 'Solver not found or not eligible'
        });
      }
    }

    const oldSolverId = ticket.solverId;
    ticket.solverId = solverId || null;
    ticket.lastActivityAt = new Date();
    await ticket.save();

    // Create audit log
    await createAuditLog(
      ticket.id,
      req.user.id,
      'admin',
      'assign_solver',
      'solverId',
      oldSolverId,
      solverId,
      {},
      req.ip
    );

    // Get updated ticket with solver details
    const updatedTicket = await SupportTicket.findByPk(id, {
      include: [
        {
          model: User,
          as: 'solver',
          attributes: ['id', 'name', 'email']
        }
      ]
    });

    // Emit WebSocket event
    req.io?.to('admin:support').emit('support:ticket:solver-assigned', {
      ticketId: id,
      solver: updatedTicket.solver
    });

    res.json({
      success: true,
      message: solverId ? 'Solver assigned successfully' : 'Solver unassigned successfully',
      data: { solver: updatedTicket.solver }
    });
  } catch (error) {
    console.error('Error assigning solver:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to assign solver',
      error: error.message
    });
  }
};

// Assign category to ticket
exports.assignCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { serviceId } = req.body;

    const ticket = await SupportTicket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Validate category
    if (serviceId) {
      const category = await SupportCategory.findOne({
        where: { id: serviceId, isActive: true }
      });

      if (!category) {
        return res.status(404).json({
          success: false,
          message: 'Category not found or inactive'
        });
      }

      // Auto-set SLA if category has default SLA
      if (category.slaHours && !ticket.slaDeadline) {
        ticket.slaDeadline = new Date(Date.now() + category.slaHours * 60 * 60 * 1000);
      }
    }

    const oldServiceId = ticket.serviceId;
    ticket.serviceId = serviceId || null;
    ticket.lastActivityAt = new Date();
    await ticket.save();

    // Create audit log
    await createAuditLog(
      ticket.id,
      req.user.id,
      'admin',
      'assign_category',
      'serviceId',
      oldServiceId,
      serviceId,
      {},
      req.ip
    );

    // Get updated ticket with category details
    const updatedTicket = await SupportTicket.findByPk(id, {
      include: [
        {
          model: SupportCategory,
          as: 'serviceCategory',
          attributes: ['id', 'name', 'icon', 'color', 'slaHours']
        }
      ]
    });

    // Emit WebSocket event
    req.io?.to('admin:support').emit('support:ticket:category-assigned', {
      ticketId: id,
      category: updatedTicket.category
    });

    res.json({
      success: true,
      message: serviceId ? 'Category assigned successfully' : 'Category unassigned successfully',
      data: { category: updatedTicket.serviceCategory }
    });
  } catch (error) {
    console.error('Error assigning category:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to assign category',
      error: error.message
    });
  }
};

module.exports = exports;
