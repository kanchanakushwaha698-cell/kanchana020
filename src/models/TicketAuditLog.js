const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// AuditLog model to track all changes to support tickets
const TicketAuditLog = sequelize.define('TicketAuditLog', {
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
  actorId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'User or Admin who made the change'
  },
  actorType: {
    type: DataTypes.ENUM('user', 'admin', 'system'),
    allowNull: false,
    defaultValue: 'admin'
  },
  action: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: 'Action performed: created, status_changed, assigned, priority_changed, etc.'
  },
  field: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'Field that was changed'
  },
  oldValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Previous value (JSON string for complex values)'
  },
  newValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'New value (JSON string for complex values)'
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: {},
    comment: 'Additional context data'
  },
  ipAddress: {
    type: DataTypes.STRING(45),
    allowNull: true,
    comment: 'IP address of the actor'
  }
}, {
  tableName: 'ticket_audit_logs',
  timestamps: true,
  underscored: true,
  updatedAt: false, // Audit logs are immutable
  indexes: [
    { fields: ['ticket_id'] },
    { fields: ['actor_id'] },
    { fields: ['action'] },
    { fields: ['created_at'] }
  ]
});

module.exports = TicketAuditLog;
