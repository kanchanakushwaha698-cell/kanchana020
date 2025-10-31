const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SolverProfile = sequelize.define('SolverProfile', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.INTEGER,
      field: 'user_id',
      allowNull: false,
      unique: true,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    skills: {
      type: DataTypes.JSON,
      defaultValue: [],
      comment: 'Array of skill tags'
    },
    specializations: {
      type: DataTypes.JSON,
      defaultValue: [],
      comment: 'Service categories this solver specializes in'
    },
    maxCapacity: {
      type: DataTypes.INTEGER,
      field: 'max_capacity',
      defaultValue: 10,
      allowNull: false,
      validate: {
        min: 1,
        max: 100
      },
      comment: 'Maximum concurrent tickets'
    },
    currentLoad: {
      type: DataTypes.INTEGER,
      field: 'current_load',
      defaultValue: 0,
      allowNull: false,
      comment: 'Current number of open tickets'
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      field: 'is_active',
      defaultValue: true,
      allowNull: false
    },
    availabilityStatus: {
      type: DataTypes.ENUM('online', 'away', 'busy', 'offline'),
      field: 'availability_status',
      defaultValue: 'offline',
      allowNull: false
    },
    lastSeenAt: {
      type: DataTypes.DATE,
      field: 'last_seen_at',
      allowNull: true
    },
    autoAssignEnabled: {
      type: DataTypes.BOOLEAN,
      field: 'auto_assign_enabled',
      defaultValue: true,
      allowNull: false,
      comment: 'Allow auto-assignment of tickets'
    },
    assignmentRule: {
      type: DataTypes.ENUM('round_robin', 'load_based', 'skill_match', 'manual_only'),
      field: 'assignment_rule',
      defaultValue: 'load_based',
      allowNull: false
    },
    priority: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
      comment: 'Higher priority solvers get assigned first'
    },
    workingHours: {
      type: DataTypes.JSON,
      field: 'working_hours',
      defaultValue: null,
      comment: 'Schedule: {monday: {start: "09:00", end: "17:00"}, ...}'
    },
    responseTimeAvg: {
      type: DataTypes.INTEGER,
      field: 'response_time_avg',
      defaultValue: 0,
      comment: 'Average first response time in minutes'
    },
    resolutionTimeAvg: {
      type: DataTypes.INTEGER,
      field: 'resolution_time_avg',
      defaultValue: 0,
      comment: 'Average resolution time in minutes'
    },
    ticketsResolved: {
      type: DataTypes.INTEGER,
      field: 'tickets_resolved',
      defaultValue: 0,
      allowNull: false
    },
    customerSatisfaction: {
      type: DataTypes.DECIMAL(3, 2),
      field: 'customer_satisfaction',
      defaultValue: 0.00,
      validate: {
        min: 0,
        max: 5
      },
      comment: 'Average rating out of 5'
    },
    metadata: {
      type: DataTypes.JSON,
      defaultValue: {},
      comment: 'Additional solver info (timezone, language, etc.)'
    }
  }, {
    tableName: 'solver_profiles',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['user_id'], unique: true },
      { fields: ['is_active'] },
      { fields: ['availability_status'] },
      { fields: ['auto_assign_enabled'] },
      { fields: ['current_load'] },
      { fields: ['priority'] }
    ],
    hooks: {
      beforeUpdate: (profile) => {
        // Ensure currentLoad doesn't exceed maxCapacity
        if (profile.changed('currentLoad') && profile.currentLoad > profile.maxCapacity) {
          profile.currentLoad = profile.maxCapacity;
        }
      }
    }
  });

  return SolverProfile;
};
