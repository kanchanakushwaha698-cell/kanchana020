const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserRequest = sequelize.define('UserRequest', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.INTEGER,
      field: 'user_id',
      allowNull: true, // Allow anonymous requests
      references: {
        model: 'users',
        key: 'id'
      }
    },
    subject: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Subject is required' },
        len: { args: [3, 255], msg: 'Subject must be 3-255 characters' }
      }
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Message is required' }
      }
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: true, // For anonymous users
      validate: {
        isEmail: { msg: 'Invalid email format' }
      }
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: true // For anonymous users
    },
    phone: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    attachments: {
      type: DataTypes.JSON,
      defaultValue: [],
      comment: 'Array of file paths or URLs'
    },
    detectedServiceId: {
      type: DataTypes.INTEGER,
      field: 'detected_service_id',
      allowNull: true,
      references: {
        model: 'support_categories',
        key: 'id'
      },
      comment: 'Auto-detected service category'
    },
    assignedServiceId: {
      type: DataTypes.INTEGER,
      field: 'assigned_service_id',
      allowNull: true,
      references: {
        model: 'support_categories',
        key: 'id'
      },
      comment: 'Admin manually assigned service'
    },
    assignedSolverId: {
      type: DataTypes.INTEGER,
      field: 'assigned_solver_id',
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      },
      comment: 'Admin manually assigned solver'
    },
    status: {
      type: DataTypes.ENUM('new', 'pending_review', 'converted', 'discarded', 'spam'),
      defaultValue: 'new',
      allowNull: false,
      validate: {
        isIn: {
          args: [['new', 'pending_review', 'converted', 'discarded', 'spam']],
          msg: 'Invalid status'
        }
      }
    },
    convertedTicketId: {
      type: DataTypes.INTEGER,
      field: 'converted_ticket_id',
      allowNull: true,
      references: {
        model: 'support_tickets',
        key: 'id'
      },
      comment: 'Ticket created from this request'
    },
    source: {
      type: DataTypes.STRING(50),
      defaultValue: 'web',
      allowNull: false,
      validate: {
        isIn: {
          args: [['web', 'mobile', 'api', 'email', 'chat']],
          msg: 'Invalid source'
        }
      }
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
      defaultValue: 'medium',
      allowNull: false
    },
    ipAddress: {
      type: DataTypes.STRING(45),
      field: 'ip_address',
      allowNull: true,
      comment: 'IPv4 or IPv6'
    },
    userAgent: {
      type: DataTypes.TEXT,
      field: 'user_agent',
      allowNull: true
    },
    metadata: {
      type: DataTypes.JSON,
      defaultValue: {},
      comment: 'Additional context (referrer, browser info, etc.)'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Admin internal notes'
    },
    convertedAt: {
      type: DataTypes.DATE,
      field: 'converted_at',
      allowNull: true
    },
    convertedBy: {
      type: DataTypes.INTEGER,
      field: 'converted_by',
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      }
    }
  }, {
    tableName: 'user_requests',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['status'] },
      { fields: ['detected_service_id'] },
      { fields: ['assigned_service_id'] },
      { fields: ['assigned_solver_id'] },
      { fields: ['converted_ticket_id'] },
      { fields: ['source'] },
      { fields: ['created_at'] },
      { fields: ['email'] },
      { fields: ['status', 'created_at'] }
    ],
    hooks: {
      beforeCreate: (request) => {
        // Auto-detect service based on keywords if not already set
        if (!request.detectedServiceId && request.subject && request.message) {
          // This will be implemented in service layer
          // For now, just log
          console.log('Auto-detection will happen in service layer');
        }
      }
    }
  });

  return UserRequest;
};
