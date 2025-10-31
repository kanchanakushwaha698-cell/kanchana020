const SolverSubmission = require('../models/SolverSubmission');
const User = require('../models/User');

// Public endpoint - Submit solver request
exports.submitSolverRequest = async (req, res) => {
  try {
    const { platform, issueType, details, email, phone, source, status } = req.body;

    // Validation
    if (!platform || !issueType || !details || !email) {
      return res.status(400).json({ 
        success: false,
        error: 'Missing required fields: platform, issueType, details, email' 
      });
    }

    // Create submission
    const submission = await SolverSubmission.create({
      platform,
      issueType,
      details,
      email,
      phone: phone || '',
      source: source || 'solver_tools',
      status: status || 'new',
      priority: 'medium'
    });

    // Send real-time notification to admins
    if (req.io) {
      req.io.to('role:admin').emit('solver:submission:created', {
        id: submission.id,
        platform: submission.platform,
        issueType: submission.issueType,
        email: submission.email,
        status: submission.status,
        createdAt: submission.createdAt
      });
    }

    res.status(201).json({
      success: true,
      message: 'Solver request submitted successfully',
      data: {
        id: submission.id,
        platform: submission.platform,
        issueType: submission.issueType,
        status: submission.status,
        createdAt: submission.createdAt
      }
    });
  } catch (error) {
    console.error('Error submitting solver request:', error);
    res.status(500).json({ 
      success: false,
      error: error.message || 'Failed to submit solver request' 
    });
  }
};

// Admin - List all solver submissions
exports.listSubmissions = async (req, res) => {
  try {
    const { 
      status, 
      platform, 
      priority,
      page = 1, 
      limit = 20, 
      sort = 'created_at', 
      order = 'DESC' 
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (status) where.status = status;
    if (platform) where.platform = platform;
    if (priority) where.priority = priority;

    const { count, rows } = await SolverSubmission.findAndCountAll({
      where,
      include: [
        { 
          model: User, 
          as: 'assignedAgent', 
          attributes: ['id', 'name', 'email', 'username'],
          required: false
        }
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
    console.error('Error listing solver submissions:', error);
    res.status(500).json({ 
      success: false,
      error: error.message || 'Failed to list solver submissions' 
    });
  }
};

// Admin - Get single submission
exports.getSubmission = async (req, res) => {
  try {
    const { id } = req.params;

    const submission = await SolverSubmission.findByPk(id, {
      include: [
        { 
          model: User, 
          as: 'assignedAgent', 
          attributes: ['id', 'name', 'email', 'username']
        }
      ]
    });

    if (!submission) {
      return res.status(404).json({ 
        success: false,
        error: 'Solver submission not found' 
      });
    }

    res.json({ 
      success: true,
      data: submission 
    });
  } catch (error) {
    console.error('Error getting solver submission:', error);
    res.status(500).json({ 
      success: false,
      error: error.message || 'Failed to get solver submission' 
    });
  }
};

// Admin - Update submission
exports.updateSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, priority, assignedTo, notes } = req.body;

    const submission = await SolverSubmission.findByPk(id);

    if (!submission) {
      return res.status(404).json({ 
        success: false,
        error: 'Solver submission not found' 
      });
    }

    const updates = {};
    if (status !== undefined) updates.status = status;
    if (priority !== undefined) updates.priority = priority;
    if (assignedTo !== undefined) updates.assignedTo = assignedTo;
    if (notes !== undefined) updates.notes = notes;
    
    if (status === 'resolved' && !submission.resolvedAt) {
      updates.resolvedAt = new Date();
    }

    await submission.update(updates);

    // Send real-time update
    if (req.io) {
      req.io.to('role:admin').emit('solver:submission:updated', {
        id: submission.id,
        platform: submission.platform,
        status: submission.status,
        priority: submission.priority
      });
    }

    res.json({ 
      success: true,
      message: 'Solver submission updated successfully',
      data: submission 
    });
  } catch (error) {
    console.error('Error updating solver submission:', error);
    res.status(500).json({ 
      success: false,
      error: error.message || 'Failed to update solver submission' 
    });
  }
};

// Admin - Delete submission
exports.deleteSubmission = async (req, res) => {
  try {
    const { id } = req.params;

    const submission = await SolverSubmission.findByPk(id);

    if (!submission) {
      return res.status(404).json({ 
        success: false,
        error: 'Solver submission not found' 
      });
    }

    await submission.destroy();

    // Send real-time notification
    if (req.io) {
      req.io.to('role:admin').emit('solver:submission:deleted', { id });
    }

    res.json({ 
      success: true,
      message: 'Solver submission deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting solver submission:', error);
    res.status(500).json({ 
      success: false,
      error: error.message || 'Failed to delete solver submission' 
    });
  }
};
