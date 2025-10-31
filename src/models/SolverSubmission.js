const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SolverSubmission = sequelize.define('SolverSubmission', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  platform: {
    type: DataTypes.STRING(50),
    allowNull: false,
    comment: 'Platform: youtube, facebook, instagram, general'
  },
  issueType: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'issue_type',
    comment: 'Type of issue selected by user'
  },
  details: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: 'Detailed description of the issue'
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
  phone: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: 'Optional phone number'
  },
  status: {
    type: DataTypes.ENUM('new', 'in_progress', 'resolved', 'closed'),
    allowNull: false,
    defaultValue: 'new',
    comment: 'Current status of the solver request'
  },
  source: {
    type: DataTypes.STRING(50),
    defaultValue: 'solver_tools',
    comment: 'Source of the submission'
  },
  priority: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
    defaultValue: 'medium'
  },
  assignedTo: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'assigned_to',
    comment: 'Admin/agent assigned to handle this request'
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Internal admin notes'
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'resolved_at'
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: {},
    comment: 'Additional metadata (files, attachments, etc.)'
  }
}, {
  tableName: 'solver_submissions',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['platform'] },
    { fields: ['status'] },
    { fields: ['email'] },
    { fields: ['created_at'] }
  ]
});

module.exports = SolverSubmission;
