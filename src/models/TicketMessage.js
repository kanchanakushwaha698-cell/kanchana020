const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// TicketMessage model for conversation thread (public replies + internal notes)
const TicketMessage = sequelize.define('TicketMessage', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  ticketId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'support_tickets',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  authorType: {
    type: DataTypes.ENUM('user', 'admin', 'system'),
    allowNull: false,
    defaultValue: 'user',
    comment: 'Type of author: user (requester), admin (staff), system (automated)'
  },
  authorId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'User ID or Admin ID based on authorType'
  },
  body: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Message body is required'
      },
      len: {
        args: [1, 10000],
        msg: 'Message must be between 1 and 10000 characters'
      }
    }
  },
  isInternal: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    comment: 'Internal notes (visible only to staff) vs public replies (visible to user)'
  },
  attachments: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: [],
    comment: 'Array of attachment objects with {filename, url, size, mimeType}'
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: {},
    comment: 'Additional metadata like email headers, webhook data, etc.'
  }
}, {
  tableName: 'ticket_messages',
  timestamps: true,
  underscored: true,
  updatedAt: false, // Messages are immutable once created
  indexes: [
    { fields: ['ticket_id'] },
    { fields: ['author_type'] },
    { fields: ['author_id'] },
    { fields: ['is_internal'] },
    { fields: ['created_at'] }
  ]
});

module.exports = TicketMessage;
