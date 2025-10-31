const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Support ticket model handles user submitted support requests and admin workflow
const SupportTicket = sequelize.define('SupportTicket', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  ticketNumber: {
    type: DataTypes.STRING(30),
    unique: true,
    allowNull: false,
    field: 'ticketNumber' // Explicit column name to override underscored: true
  },
  name: {
    type: DataTypes.STRING(120),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Name is required'
      },
      len: {
        args: [2, 120],
        msg: 'Name must be between 2 and 120 characters'
      }
    }
  },
  email: {
    type: DataTypes.STRING(150),
    allowNull: false,
    validate: {
      isEmail: {
        msg: 'Please provide a valid email address'
      }
    }
  },
  ticketName: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'ticket_name',
    comment: 'Admin-editable display name for the ticket',
    validate: {
      len: {
        args: [3, 200],
        msg: 'Ticket name must be between 3 and 200 characters'
      }
    }
  },
  subject: {
    type: DataTypes.STRING(200),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Subject is required'
      },
      len: {
        args: [5, 200],
        msg: 'Subject must be between 5 and 200 characters'
      }
    }
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Description is required'
      },
      len: {
        args: [20, 5000],
        msg: 'Description must be between 20 and 5000 characters'
      }
    }
  },
  platform: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  category: {
    type: DataTypes.STRING(50),
    allowNull: true,
    defaultValue: 'general'
  },
  priority: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
    allowNull: false,
    defaultValue: 'medium'
  },
  status: {
    type: DataTypes.ENUM('open', 'in_progress', 'waiting_on_user', 'resolved', 'closed'),
    allowNull: false,
    defaultValue: 'open',
    comment: 'Ticket workflow status'
  },
  serviceId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'service_id',
    comment: 'Reference to Service (Our Service category)',
    references: {
      model: 'services',
      key: 'id'
    }
  },
  solverId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'solver_id',
    comment: 'Admin/agent assigned to solve this ticket',
    references: {
      model: 'users',
      key: 'id'
    }
  },
  tags: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: [],
    comment: 'Tags for categorization and search'
  },
  slaDeadline: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'sla_deadline',
    comment: 'SLA deadline for this ticket'
  },
  slaBreached: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'sla_breached',
    comment: 'Whether SLA was breached'
  },
  lastActivityAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'last_activity_at',
    comment: 'Last activity timestamp (message/update)'
  },
  attachments: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: []
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  assignedTo: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'assigned_to'  // Map to database column name
  },
  adminNotes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  resolutionSummary: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  lastUpdatedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  tableName: 'support_tickets',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['status'] },
    { fields: ['priority'] },
    { fields: ['assigned_to'] },  // Fixed to match database column
    { fields: ['created_at'] }  // Fixed to match underscored convention
  ],
  hooks: {
    beforeValidate: (ticket) => {
      if (!ticket.ticketNumber) {
        const now = new Date();
        const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
        const randomPart = Math.floor(1000 + Math.random() * 9000);
        ticket.ticketNumber = `SUP-${datePart}-${randomPart}`;
      }
      // Auto-set ticketName from subject if not provided
      if (!ticket.ticketName && ticket.subject) {
        ticket.ticketName = ticket.subject;
      }
      // Update lastActivityAt
      if (ticket.changed()) {
        ticket.lastActivityAt = new Date();
      }
    }
  }
});

module.exports = SupportTicket;
