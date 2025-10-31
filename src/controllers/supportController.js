const { validationResult } = require('express-validator');
const { Op } = require('sequelize');
const { SupportTicket, User } = require('../models');
const { emitSupportTicketCreated, emitSupportTicketUpdated } = require('../utils/eventBus');

const ticketIncludes = [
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
    as: 'updatedBy',
    attributes: ['id', 'name', 'email']
  }
];

const priorityOrdering = SupportTicket.sequelize.literal(
  "CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END"
);

const statusWhitelist = ['new', 'in_progress', 'resolved', 'closed'];

const sanitizeTicket = (ticket) => (ticket ? ticket.toJSON() : null);

const createTicket = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const {
    name,
    email,
    subject,
    description,
    platform = 'general',
    category = 'general',
    priority = 'medium',
    attachments = []
  } = req.body;

  try {
    const ticket = await SupportTicket.create({
      name,
      email,
      subject,
      description,
      platform,
      category,
      priority,
      attachments,
      status: 'new',
      userId: req.user?.id || null,
      lastUpdatedBy: req.user?.id || null
    });

    const createdTicket = await SupportTicket.findByPk(ticket.id, {
      include: ticketIncludes
    });

    emitSupportTicketCreated(createdTicket, req.user?.id || null);
    req.io?.to('admin:support').emit('support:ticket:created', {
      ticket: sanitizeTicket(createdTicket)
    });

    return res.status(201).json({
      success: true,
      message: 'Support request submitted successfully',
      data: sanitizeTicket(createdTicket)
    });
  } catch (error) {
    console.error('Failed to create support ticket:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit support request. Please try again later.'
    });
  }
};

const listTickets = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const status = req.query.status;
  const priority = req.query.priority;
  const platform = req.query.platform;
  const search = req.query.search ? req.query.search.trim() : '';
  const sort = req.query.sort || 'recent';

  const where = {};

  if (status && statusWhitelist.includes(status)) {
    where.status = status;
  }

  if (priority && ['low', 'medium', 'high', 'urgent'].includes(priority)) {
    where.priority = priority;
  }

  if (platform && platform !== 'all') {
    where.platform = platform;
  }

  if (search) {
    where[Op.or] = [
      { subject: { [Op.like]: `%${search}%` } },
      { description: { [Op.like]: `%${search}%` } },
      { ticketNumber: { [Op.like]: `%${search}%` } },
      { email: { [Op.like]: `%${search}%` } },
      { name: { [Op.like]: `%${search}%` } }
    ];
  }

  let order;
  switch (sort) {
    case 'oldest':
      order = [['createdAt', 'ASC']];
      break;
    case 'priority':
      order = [[priorityOrdering, 'DESC'], ['createdAt', 'DESC']];
      break;
    case 'status':
      order = [['status', 'ASC'], ['createdAt', 'DESC']];
      break;
    default:
      order = [['createdAt', 'DESC']];
  }

  try {
    const { rows, count } = await SupportTicket.findAndCountAll({
      where,
      include: ticketIncludes,
      order,
      offset: (page - 1) * limit,
      limit
    });

    return res.status(200).json({
      success: true,
      data: rows.map(sanitizeTicket),
      meta: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Failed to list support tickets:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve support tickets'
    });
  }
};

const getTicket = async (req, res) => {
  try {
    const ticket = await SupportTicket.findByPk(req.params.id, {
      include: ticketIncludes
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: sanitizeTicket(ticket)
    });
  } catch (error) {
    console.error('Failed to get support ticket:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load support ticket'
    });
  }
};

const updateTicket = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  try {
    const ticket = await SupportTicket.findByPk(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    const {
      status,
      priority,
      assignedTo,
      adminNotes,
      resolutionSummary
    } = req.body;

    const changes = {};

    if (status && statusWhitelist.includes(status) && ticket.status !== status) {
      ticket.status = status;
      changes.status = status;

      if (status === 'resolved' || status === 'closed') {
        ticket.resolvedAt = new Date();
      } else if (!['resolved', 'closed'].includes(status)) {
        ticket.resolvedAt = null;
      }
    }

    if (priority && ['low', 'medium', 'high', 'urgent'].includes(priority) && ticket.priority !== priority) {
      ticket.priority = priority;
      changes.priority = priority;
    }

    if (typeof assignedTo !== 'undefined') {
      if (assignedTo === null || assignedTo === '') {
        ticket.assignedTo = null;
        changes.assignedTo = null;
      } else {
        const user = await User.findByPk(assignedTo);
        if (!user) {
          return res.status(404).json({
            success: false,
            message: 'Assigned user not found'
          });
        }
        ticket.assignedTo = user.id;
        changes.assignedTo = user.id;
      }
    }

    if (typeof adminNotes !== 'undefined') {
      ticket.adminNotes = adminNotes;
    }

    if (typeof resolutionSummary !== 'undefined') {
      ticket.resolutionSummary = resolutionSummary;
    }

    ticket.lastUpdatedBy = req.user?.id || ticket.lastUpdatedBy;

    await ticket.save();

    const updatedTicket = await SupportTicket.findByPk(ticket.id, {
      include: ticketIncludes
    });

    emitSupportTicketUpdated(updatedTicket, req.user?.id || null, changes);
    req.io?.to('admin:support').emit('support:ticket:updated', {
      ticket: sanitizeTicket(updatedTicket),
      changes
    });

    return res.status(200).json({
      success: true,
      message: 'Support ticket updated successfully',
      data: sanitizeTicket(updatedTicket)
    });
  } catch (error) {
    console.error('Failed to update support ticket:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update support ticket'
    });
  }
};

const deleteTicket = async (req, res) => {
  try {
    const ticket = await SupportTicket.findByPk(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found'
      });
    }

    await ticket.destroy();

    req.io?.to('admin:support').emit('support:ticket:deleted', {
      ticketId: ticket.id
    });

    return res.status(200).json({
      success: true,
      message: 'Support ticket deleted'
    });
  } catch (error) {
    console.error('Failed to delete support ticket:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete support ticket'
    });
  }
};

module.exports = {
  createTicket,
  listTickets,
  getTicket,
  updateTicket,
  deleteTicket
};
