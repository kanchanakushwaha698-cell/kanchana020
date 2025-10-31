const { UserRequest, SupportTicket, SupportCategory, User } = require('../models');
const { Op } = require('sequelize');

// Auto-detect service category based on keywords
function detectServiceCategory(subject, message, categories) {
  const text = `${subject} ${message}`.toLowerCase();
  
  // Keyword mapping for auto-categorization - weighted scoring
  const keywordMap = {
    'Technical Support': [
      { word: 'video editing', weight: 10 },
      { word: 'editing', weight: 5 },
      { word: 'color grading', weight: 8 },
      { word: 'audio enhancement', weight: 8 },
      { word: 'transitions', weight: 5 },
      { word: 'effects', weight: 5 },
      { word: 'bug', weight: 3 },
      { word: 'error', weight: 3 },
      { word: 'not working', weight: 3 },
      { word: 'technical', weight: 2 },
      { word: 'problem', weight: 2 },
      { word: 'issue', weight: 2 }
    ],
    'Account & Billing': [
      { word: 'payment', weight: 5 },
      { word: 'billing', weight: 5 },
      { word: 'invoice', weight: 5 },
      { word: 'subscription', weight: 5 },
      { word: 'refund', weight: 5 },
      { word: 'charge', weight: 3 },
      { word: 'account', weight: 2 },
      { word: 'password', weight: 2 },
      { word: 'login', weight: 2 }
    ],
    'Bug Report': [
      { word: 'bug', weight: 5 },
      { word: 'glitch', weight: 5 },
      { word: 'broken', weight: 4 },
      { word: 'malfunction', weight: 4 },
      { word: 'defect', weight: 4 },
      { word: 'fault', weight: 3 }
    ],
    'Feature Request': [
      { word: 'channel management', weight: 10 },
      { word: 'management', weight: 4 },
      { word: 'content strategy', weight: 8 },
      { word: 'upload scheduling', weight: 8 },
      { word: 'seo optimization', weight: 8 },
      { word: 'analytics tracking', weight: 8 },
      { word: 'feature', weight: 5 },
      { word: 'request', weight: 3 },
      { word: 'suggest', weight: 3 },
      { word: 'improve', weight: 3 },
      { word: 'enhancement', weight: 3 }
    ],
    'Content Issue': [
      { word: 'digital consultation', weight: 10 },
      { word: 'consultation', weight: 8 },
      { word: 'growth strategy', weight: 8 },
      { word: 'brand development', weight: 8 },
      { word: 'monetization', weight: 8 },
      { word: 'audience analysis', weight: 8 },
      { word: 'video', weight: 3 },
      { word: 'blog', weight: 3 },
      { word: 'content', weight: 2 },
      { word: 'image', weight: 2 },
      { word: 'post', weight: 2 },
      { word: 'article', weight: 2 }
    ],
    'General Inquiry': [
      { word: 'question', weight: 3 },
      { word: 'how to', weight: 3 },
      { word: 'help', weight: 2 },
      { word: 'info', weight: 2 },
      { word: 'information', weight: 2 },
      { word: 'inquiry', weight: 3 }
    ]
  };
  
  // Score each category with weights
  const scores = {};
  categories.forEach(cat => {
    const keywords = keywordMap[cat.name] || [];
    scores[cat.id] = keywords.reduce((total, kw) => {
      if (text.includes(kw.word)) {
        return total + kw.weight;
      }
      return total;
    }, 0);
  });
  
  // Find category with highest score
  const bestMatch = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return bestMatch && bestMatch[1] > 0 ? parseInt(bestMatch[0]) : null;
}

// Submit new support request from frontend form
exports.submitRequest = async (req, res) => {
  try {
    const { subject, message, email, name, phone, category, attachments } = req.body;
    const userId = req.user?.id || null; // Optional auth
    
    if (!subject || !message) {
      return res.status(400).json({ error: 'Subject and message are required' });
    }
    
    // Get all categories for auto-detection
    const categories = await SupportCategory.findAll({ where: { isActive: true } });
    
    // Auto-detect service if not provided
    let detectedServiceId = category || null;
    if (!detectedServiceId && categories.length > 0) {
      detectedServiceId = detectServiceCategory(subject, message, categories);
    }
    
    // Create request
    const request = await UserRequest.create({
      userId,
      subject,
      message,
      email: email || req.user?.email,
      name: name || req.user?.name,
      phone,
      attachments: attachments || [],
      detectedServiceId,
      status: 'new',
      source: 'web',
      priority: 'medium',
      ipAddress: req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      metadata: {
        referrer: req.headers.referer || req.headers.referrer,
        timestamp: new Date().toISOString()
      }
    });
    
    // Reload request with associations
    const requestWithAssociations = await UserRequest.findByPk(request.id, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
        { model: SupportCategory, as: 'detectedService', attributes: ['id', 'name', 'icon', 'color'] },
        { model: SupportCategory, as: 'assignedService', attributes: ['id', 'name', 'icon', 'color'] }
      ]
    });
    
    // Emit WebSocket event for real-time updates
    if (req.io) {
      req.io.emit('support:request:created', {
        request: requestWithAssociations
      });
    }
    
    res.status(201).json({
      success: true,
      message: 'Support request submitted successfully',
      data: requestWithAssociations
    });
  } catch (error) {
    console.error('Error submitting support request:', error);
    res.status(500).json({ error: error.message || 'Failed to submit support request' });
  }
};

// List all user requests (admin only)
exports.listRequests = async (req, res) => {
  try {
    const {
      status,
      source,
      priority,
      search,
      page = 1,
      limit = 20,
      sort = 'created_at',
      order = 'DESC'
    } = req.query;
    
    const where = {};
    
    if (status) {
      where.status = Array.isArray(status) ? { [Op.in]: status } : status;
    }
    
    if (source) {
      where.source = source;
    }
    
    if (priority) {
      where.priority = priority;
    }
    
    if (search) {
      where[Op.or] = [
        { subject: { [Op.like]: `%${search}%` } },
        { message: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { name: { [Op.like]: `%${search}%` } }
      ];
    }
    
    const offset = (page - 1) * limit;
    
    const { count, rows } = await UserRequest.findAndCountAll({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'username'] },
        { model: SupportCategory, as: 'detectedService', attributes: ['id', 'name', 'icon', 'color'] },
        { model: SupportCategory, as: 'assignedService', attributes: ['id', 'name', 'icon', 'color'] },
        { model: User, as: 'assignedSolver', attributes: ['id', 'name', 'email', 'username'] },
        { model: SupportTicket, as: 'convertedTicket', attributes: ['id', 'ticketNumber', 'ticketName', 'status'] },
        { model: User, as: 'converter', attributes: ['id', 'name', 'email'] }
      ],
      order: [[sort, order]],
      limit: parseInt(limit),
      offset
    });
    
    res.json({
      success: true,
      data: rows,
      meta: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Error listing support requests:', error);
    res.status(500).json({ error: error.message || 'Failed to list support requests' });
  }
};

// Get single request details
exports.getRequest = async (req, res) => {
  try {
    const { id } = req.params;
    
    const request = await UserRequest.findByPk(id, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'username'] },
        { model: SupportCategory, as: 'detectedService' },
        { model: SupportCategory, as: 'assignedService' },
        { model: User, as: 'assignedSolver', attributes: ['id', 'name', 'email', 'username'] },
        { model: SupportTicket, as: 'convertedTicket' },
        { model: User, as: 'converter', attributes: ['id', 'name', 'email'] }
      ]
    });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    res.json({ success: true, data: request });
  } catch (error) {
    console.error('Error getting support request:', error);
    res.status(500).json({ error: error.message || 'Failed to get support request' });
  }
};

// Update request (assign service, solver, status, notes)
exports.updateRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { assignedServiceId, assignedSolverId, status, notes, priority } = req.body;
    
    const request = await UserRequest.findByPk(id);
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    const updates = {};
    if (assignedServiceId !== undefined) updates.assignedServiceId = assignedServiceId;
    if (assignedSolverId !== undefined) updates.assignedSolverId = assignedSolverId;
    if (status !== undefined) updates.status = status;
    if (notes !== undefined) updates.notes = notes;
    if (priority !== undefined) updates.priority = priority;
    
    await request.update(updates);
    
    // Reload with associations
    await request.reload({
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
        { model: SupportCategory, as: 'detectedService' },
        { model: SupportCategory, as: 'assignedService' },
        { model: User, as: 'assignedSolver', attributes: ['id', 'name', 'email'] }
      ]
    });
    
    // Emit WebSocket event
    if (req.io) {
      req.io.emit('support:request:updated', { request });
    }
    
    res.json({
      success: true,
      message: 'Request updated successfully',
      data: request
    });
  } catch (error) {
    console.error('Error updating support request:', error);
    res.status(500).json({ error: error.message || 'Failed to update support request' });
  }
};

// Convert request to ticket
exports.convertToTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { ticketName, serviceId, solverId, priority, status } = req.body;
    
    const request = await UserRequest.findByPk(id, {
      include: [
        { model: User, as: 'user' },
        { model: SupportCategory, as: 'assignedService' },
        { model: SupportCategory, as: 'detectedService' }
      ]
    });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    if (request.status === 'converted') {
      return res.status(400).json({ error: 'Request already converted to ticket' });
    }
    
    // Determine service and solver
    const finalServiceId = serviceId || request.assignedServiceId || request.detectedServiceId;
    const finalSolverId = solverId || request.assignedSolverId;
    const finalPriority = priority || request.priority;
    
    // Create ticket
    const ticket = await SupportTicket.create({
      ticketName: ticketName || request.subject,
      subject: request.subject,
      message: request.message,
      userId: request.userId,
      email: request.email,
      name: request.name,
      phone: request.phone,
      serviceId: finalServiceId,
      solverId: finalSolverId,
      priority: finalPriority,
      status: status || 'open',
      source: request.source,
      metadata: {
        ...request.metadata,
        convertedFromRequestId: request.id
      }
    });
    
    // Update request status
    await request.update({
      status: 'converted',
      convertedTicketId: ticket.id,
      convertedAt: new Date(),
      convertedBy: req.user.id
    });
    
    // Emit WebSocket events
    if (req.io) {
      req.io.emit('support:request:converted', {
        request: await request.reload({ include: [{ model: SupportTicket, as: 'convertedTicket' }] })
      });
      req.io.emit('support:ticket:created', {
        ticket: await SupportTicket.findByPk(ticket.id, {
          include: [
            { model: User, as: 'requester' },
            { model: User, as: 'solver' },
            { model: SupportCategory, as: 'serviceCategory' }
          ]
        })
      });
    }
    
    res.status(201).json({
      success: true,
      message: 'Request converted to ticket successfully',
      data: {
        request,
        ticket
      }
    });
  } catch (error) {
    console.error('Error converting request to ticket:', error);
    res.status(500).json({ error: error.message || 'Failed to convert request to ticket' });
  }
};

// Bulk operations
exports.bulkUpdateRequests = async (req, res) => {
  try {
    const { requestIds, updates } = req.body;
    
    if (!requestIds || !Array.isArray(requestIds) || requestIds.length === 0) {
      return res.status(400).json({ error: 'requestIds array is required' });
    }
    
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ error: 'updates object is required' });
    }
    
    const allowedUpdates = ['status', 'assignedServiceId', 'assignedSolverId', 'priority'];
    const finalUpdates = {};
    
    Object.keys(updates).forEach(key => {
      if (allowedUpdates.includes(key)) {
        finalUpdates[key] = updates[key];
      }
    });
    
    const [count] = await UserRequest.update(finalUpdates, {
      where: { id: { [Op.in]: requestIds } }
    });
    
    // Emit WebSocket event
    if (req.io) {
      req.io.emit('support:requests:bulk_updated', {
        requestIds,
        updates: finalUpdates,
        count
      });
    }
    
    res.json({
      success: true,
      message: `${count} requests updated successfully`,
      data: { count, updates: finalUpdates }
    });
  } catch (error) {
    console.error('Error bulk updating requests:', error);
    res.status(500).json({ error: error.message || 'Failed to bulk update requests' });
  }
};

// Delete/discard request
exports.deleteRequest = async (req, res) => {
  try {
    const { id } = req.params;
    
    const request = await UserRequest.findByPk(id);
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    // Mark as discarded instead of deleting
    await request.update({ status: 'discarded' });
    
    // Emit WebSocket event
    if (req.io) {
      req.io.emit('support:request:deleted', { requestId: id });
    }
    
    res.json({
      success: true,
      message: 'Request discarded successfully'
    });
  } catch (error) {
    console.error('Error deleting support request:', error);
    res.status(500).json({ error: error.message || 'Failed to delete support request' });
  }
};
