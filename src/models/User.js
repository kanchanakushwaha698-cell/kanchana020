const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { sequelize } = require('../config/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(50),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'Name is required'
      },
      len: {
        args: [1, 50],
        msg: 'Name cannot exceed 50 characters'
      }
    }
  },
  username: {
    type: DataTypes.STRING(30),
    allowNull: false,
    unique: true,
    validate: {
      notEmpty: {
        msg: 'Username is required'
      },
      len: {
        args: [3, 30],
        msg: 'Username must be between 3 and 30 characters'
      },
      is: {
        args: /^[a-zA-Z0-9_]+$/,
        msg: 'Username can only contain letters, numbers, and underscores'
      }
    }
  },
  email: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true,
    validate: {
      isEmail: {
        msg: 'Please provide a valid email address'
      }
    }
  },
  mobile: {
    type: DataTypes.STRING(20),
    allowNull: true,
    validate: {
      is: {
        args: /^[\+]?[\d\s\-\(\)]{6,20}$/,
        msg: 'Please provide a valid mobile number'
      }
    }
  },
  password: {
    type: DataTypes.STRING(255),
    allowNull: false,
    validate: {
      len: {
        args: [6, 255],
        msg: 'Password must be at least 6 characters'
      }
    }
  },
  role: {
    type: DataTypes.ENUM('viewer', 'author', 'editor', 'admin', 'user'),
    defaultValue: 'user'
  },
  permissions: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  department: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  bio: {
    type: DataTypes.TEXT,
    allowNull: true,
    validate: {
      len: {
        args: [0, 500],
        msg: 'Bio cannot exceed 500 characters'
      }
    }
  },
  avatar: {
    type: DataTypes.STRING(500),
    allowNull: true,
    validate: {
      isUrl: {
        msg: 'Please provide a valid avatar image URL'
      }
    }
  },
  refreshToken: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  emailVerified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  emailVerificationToken: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  passwordResetToken: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  passwordResetExpires: {
    type: DataTypes.DATE,
    allowNull: true
  },
  loginAttempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  lockUntil: {
    type: DataTypes.DATE,
    allowNull: true
  },
  twoFactorEnabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  twoFactorSecret: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  ipWhitelist: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  preferences: {
    type: DataTypes.JSON,
    defaultValue: {
      theme: 'auto',
      language: 'en',
      timezone: 'UTC',
      notifications: {
        email: true,
        push: false
      }
    }
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  lastLogin: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'users',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['email']
    },
    {
      unique: true,
      fields: ['username']
    },
    {
      fields: ['role']
    },
    {
      fields: ['isActive']
    }
  ],
  hooks: {
    beforeCreate: async (user) => {
      if (user.password) {
        const saltRounds = 12;
        user.password = await bcrypt.hash(user.password, saltRounds);
      }
    },
    beforeUpdate: async (user) => {
      if (user.changed('password')) {
        const saltRounds = 12;
        user.password = await bcrypt.hash(user.password, saltRounds);
      }
    }
  }
});

// Role hierarchy and permissions
const ROLE_HIERARCHY = {
  viewer: 0,
  author: 1,
  editor: 2,
  admin: 3,
  user: 1
};

const ROLE_PERMISSIONS = {
  viewer: ['read'],
  author: ['read', 'write'],
  editor: ['read', 'write', 'publish', 'delete', 'manage_media', 'manage_content'],
  admin: ['read', 'write', 'publish', 'delete', 'manage_users', 'manage_settings', 'manage_media', 'manage_content'],
  user: ['read', 'write']
};

// Instance methods
User.prototype.comparePassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error('Password comparison failed');
  }
};

User.prototype.updateLastLogin = async function() {
  this.lastLogin = new Date();
  return this.save({ validate: false });
};

User.prototype.hasRole = function(role) {
  return ROLE_HIERARCHY[this.role] >= ROLE_HIERARCHY[role];
};

User.prototype.hasPermission = function(permission) {
  const normalized = permission === 'manage_content' ? 'manage_content' : permission;
  const rolePermissions = ROLE_PERMISSIONS[this.role] || [];
  const userPermissions = this.permissions || [];
  
  if (normalized === 'manage_content') {
    return rolePermissions.includes('manage_content') || rolePermissions.includes('manage_media') ||
           userPermissions.includes('manage_content') || userPermissions.includes('manage_media');
  }
  return rolePermissions.includes(normalized) || userPermissions.includes(normalized);
};

User.prototype.isLocked = function() {
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

User.prototype.incrementLoginAttempts = async function() {
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.update({
      loginAttempts: 1,
      lockUntil: null
    });
  }
  
  const updates = { loginAttempts: this.loginAttempts + 1 };
  
  if (this.loginAttempts + 1 >= 5 && !this.isLocked()) {
    updates.lockUntil = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours
  }
  
  return this.update(updates);
};

User.prototype.resetLoginAttempts = async function() {
  return this.update({
    loginAttempts: 0,
    lockUntil: null
  });
};

// Static methods
User.findByIdentifier = function(identifier) {
  const { Op } = require('sequelize');
  
  if (identifier.includes('@')) {
    return this.findOne({
      where: {
        [Op.or]: [
          { email: identifier.toLowerCase() },
          { username: { [Op.iLike]: identifier } }
        ]
      }
    });
  } else {
    return this.findOne({
      where: {
        [Op.or]: [
          { email: identifier.toLowerCase() },
          { username: { [Op.iLike]: identifier } }
        ]
      }
    });
  }
};

User.getRolePermissions = function(role) {
  return ROLE_PERMISSIONS[role] || [];
};

User.compareRoles = function(role1, role2) {
  return ROLE_HIERARCHY[role1] - ROLE_HIERARCHY[role2];
};

module.exports = User;