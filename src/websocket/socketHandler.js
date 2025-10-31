const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { Op } = require('sequelize');
const { eventBus, EVENTS } = require('../utils/eventBus');

/**
 * Enhanced WebSocket handler with role-based access control and real-time propagation
 * Supports admin dashboard with instant change propagation
 */
class SocketHandler {
  constructor(io) {
    this.io = io;
    this.setupEventListeners();
    this.setupConnectionHandler();
  }

  setupConnectionHandler() {
    this.io.on('connection', async (socket) => {
      console.log(`🔌 Client connected: ${socket.id}`);

      // Handle authentication
      socket.on('authenticate', async (token) => {
        try {
          console.log('🔐 WebSocket authentication attempt received');
          console.log('🔐 Token provided:', token ? 'Yes' : 'No');
          
          if (!token) {
            console.log('🔐 No token provided - guest user, skipping auth');
            return; // Don't send auth_error for guests
          }
          
          console.log('🔐 JWT_SECRET available:', process.env.JWT_SECRET ? 'Yes' : 'No');

          const decoded = jwt.verify(token, process.env.JWT_SECRET, {
            issuer: 'your-app-name',
            audience: 'your-app-users'
          });
          console.log('🔐 Decoded token:', JSON.stringify(decoded, null, 2));
          console.log('🔐 WebSocket auth attempt for userId:', decoded.userId || decoded.id);

          // Use Sequelize findByPk instead of findById
          const user = await User.findByPk(decoded.userId || decoded.id);

          if (!user) {
            console.error('WebSocket auth failed: User not found for userId:', decoded.userId || decoded.id);
            socket.emit('auth_error', { message: 'User not found' });
            return;
          }

          console.log('WebSocket auth successful for user:', user.email);

          // Attach user to socket
          socket.user = user;
          socket.authenticated = true;

          // Join role-based rooms
          socket.join(`role:${user.role}`);
          socket.join(`user:${user._id}`);

          // Admin users get access to all rooms
          if (user.hasRole('admin')) {
            socket.join('admin:global');
            socket.join('admin:settings');
            socket.join('admin:content');
            socket.join('admin:users');
            socket.join('admin:support');
          }

          // Editor access
          if (user.hasRole('editor')) {
            socket.join('editor:content');
            socket.join('editor:settings');
          }

          // Author access
          if (user.hasRole('author')) {
            socket.join('author:content');
          }

          socket.emit('authenticated', { 
            userId: user._id, 
            role: user.role,
            permissions: user.permissions 
          });

          console.log(`✅ User authenticated: ${user.email} (${user.role})`);
        } catch (error) {
          console.error('Socket authentication error:', error);
          // Only send auth_error if token was actually provided
          if (token) {
            socket.emit('auth_error', { message: 'Invalid token' });
          }
        }
      });

      // Handle subscription to specific content
      socket.on('subscribe', (channels) => {
        if (!socket.authenticated) {
          socket.emit('subscription_error', { message: 'Not authenticated' });
          return;
        }

        channels.forEach(channel => {
          if (this.canSubscribeToChannel(socket.user, channel)) {
            socket.join(channel);
            console.log(`📡 ${socket.user.email} subscribed to: ${channel}`);
          } else {
            socket.emit('subscription_error', { 
              message: `Access denied to channel: ${channel}` 
            });
          }
        });
      });

      socket.on('unsubscribe', (channels) => {
        channels.forEach(channel => {
          socket.leave(channel);
          console.log(`📤 ${socket.user?.email} unsubscribed from: ${channel}`);
        });
      });

      socket.on('disconnect', () => {
        console.log(`🔌 Client disconnected: ${socket.id}`);
      });
    });
  }

  setupEventListeners() {
    // Global Settings Updates (support both raw and constant event names)
    const handleSettingsUpdated = (data) => {
      this.io.to('admin:settings').emit('settings:updated', data);
      this.io.to('editor:settings').emit('settings:updated', data);
      
      // Send sanitized version to general users
      const publicData = this.sanitizeSettingsForPublic(data);
      this.io.emit('settings:public_updated', publicData);
    };
    eventBus.on('SETTINGS_UPDATED', handleSettingsUpdated);
    eventBus.on('settings.updated', handleSettingsUpdated);

    // Social Links specific update bridge
    const handleSocialLinksUpdated = (data) => {
      // data may be { socialLinks, platformsChanged, ... }
      const payload = data?.data || data;
      this.io.emit('settings:public_updated', { socialLinks: payload?.socialLinks || payload });
    };
    eventBus.on('SOCIAL_LINKS_UPDATE', handleSocialLinksUpdated);

    // Content Updates
    eventBus.on('CONTENT_PUBLISHED', (data) => {
      this.io.to('admin:content').emit('content:published', data);
      this.io.to('editor:content').emit('content:published', data);
      this.io.to('author:content').emit('content:published', data);
      
      // Notify all users of new content
      this.io.emit('content:new', {
        type: data.type,
        title: data.title,
        slug: data.slug,
        publishedAt: data.publishedAt
      });
    });

    eventBus.on('CONTENT_UPDATED', (data) => {
      this.io.to('admin:content').emit('content:updated', data);
      this.io.to('editor:content').emit('content:updated', data);
      
      if (data.authorId) {
        this.io.to(`user:${data.authorId}`).emit('content:updated', data);
      }
    });

    eventBus.on('CONTENT_DELETED', (data) => {
      this.io.to('admin:content').emit('content:deleted', data);
      this.io.to('editor:content').emit('content:deleted', data);
      
      // Notify all users if it was published content
      if (data.wasPublished) {
        this.io.emit('content:removed', { id: data.id, type: data.type });
      }
    });

    // Menu Updates
    eventBus.on('MENU_UPDATED', (data) => {
      this.io.to('admin:settings').emit('menu:updated', data);
      this.io.to('editor:settings').emit('menu:updated', data);
      this.io.emit('menu:changed', data); // All users need menu updates
    });

    // Media Updates
    eventBus.on('MEDIA_UPLOADED', (data) => {
      this.io.to('admin:content').emit('media:uploaded', data);
      this.io.to('editor:content').emit('media:uploaded', data);
      this.io.to('author:content').emit('media:uploaded', data);
    });

    eventBus.on('MEDIA_DELETED', (data) => {
      this.io.to('admin:content').emit('media:deleted', data);
      this.io.to('editor:content').emit('media:deleted', data);
    });

    // User Management (Admin only)
    eventBus.on('USER_ROLE_CHANGED', (data) => {
      this.io.to('admin:users').emit('user:role_changed', data);
      
      // Notify the affected user
      this.io.to(`user:${data.userId}`).emit('user:role_updated', {
        newRole: data.newRole,
        permissions: data.permissions
      });
    });

    eventBus.on('USER_CREATED', (data) => {
      this.io.to('admin:users').emit('user:created', data);
    });

    eventBus.on('USER_SUSPENDED', (data) => {
      this.io.to('admin:users').emit('user:suspended', data);
      this.io.to(`user:${data.userId}`).emit('user:suspended', {
        reason: data.reason,
        until: data.until
      });
    });

    // Cache invalidation notifications
    eventBus.on('CACHE_INVALIDATED', (data) => {
      this.io.to('admin:global').emit('cache:invalidated', data);
    });

    // System notifications
    eventBus.on('SYSTEM_NOTIFICATION', (data) => {
      switch (data.level) {
        case 'admin':
          this.io.to('admin:global').emit('system:notification', data);
          break;
        case 'staff':
          this.io.to('admin:global').emit('system:notification', data);
          this.io.to('editor:content').emit('system:notification', data);
          break;
        case 'all':
          this.io.emit('system:notification', data);
          break;
      }
    });

    const emitSupportEvent = (eventName, data) => {
      this.io.to('admin:support').emit(eventName, data);
      this.io.to('admin:global').emit(eventName, data);
    };

    eventBus.on(EVENTS.SUPPORT_TICKET_CREATED, (data) => {
      emitSupportEvent('support:ticket:created', data);
    });

    eventBus.on(EVENTS.SUPPORT_TICKET_UPDATED, (data) => {
      emitSupportEvent('support:ticket:updated', data);
    });

    eventBus.on(EVENTS.SUPPORT_TICKET_STATUS_CHANGED, (data) => {
      emitSupportEvent('support:ticket:status', data);
    });

    eventBus.on(EVENTS.SUPPORT_TICKET_ASSIGNED, (data) => {
      emitSupportEvent('support:ticket:assigned', data);
    });
  }

  /**
   * Check if user can subscribe to a specific channel
   */
  canSubscribeToChannel(user, channel) {
    // Admin can access everything
    if (user.hasRole('admin')) return true;

    // Role-based channel access
    if (channel.startsWith('admin:')) return false;
    if (channel.startsWith('editor:')) return user.hasRole('editor');
    if (channel.startsWith('author:')) return user.hasRole('author');
    if (channel.startsWith('user:')) {
      const userId = channel.split(':')[1];
      return userId === user._id.toString();
    }

    // Public channels (for specific content subscriptions)
    if (channel.startsWith('content:') || channel.startsWith('page:')) {
      return true;
    }

    return false;
  }

  /**
   * Sanitize settings data for public consumption
   */
  sanitizeSettingsForPublic(settingsData) {
    const publicFields = [
      'siteName',
      'siteDescription', 
      'brandColors',
      'socialLinks',
      'seo.title',
      'seo.description',
      'features.enableComments',
      'features.enableNewsletter',
      'footer'
    ];

    const sanitized = {};
    publicFields.forEach(field => {
      const value = this.getNestedValue(settingsData, field);
      if (value !== undefined) {
        this.setNestedValue(sanitized, field, value);
      }
    });

    return sanitized;
  }

  /**
   * Helper to get nested object values
   */
  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * Helper to set nested object values
   */
  setNestedValue(obj, path, value) {
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    target[lastKey] = value;
  }

  /**
   * Broadcast to specific user
   */
  broadcastToUser(userId, event, data) {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  /**
   * Broadcast to role
   */
  broadcastToRole(role, event, data) {
    this.io.to(`role:${role}`).emit(event, data);
  }

  /**
   * Broadcast to everyone
   */
  broadcast(event, data) {
    this.io.emit(event, data);
  }

  /**
   * Get connected clients count by role
   */
  getConnectedClients() {
    const clients = {};
    this.io.of('/').adapter.rooms.forEach((sockets, room) => {
      if (room.startsWith('role:')) {
        const role = room.split(':')[1];
        clients[role] = sockets.size;
      }
    });
    return clients;
  }

  /**
   * Send event to all admin users
   */
  sendEventToAdmin(eventName, data) {
    this.io.to('role:admin').emit(eventName, data);
  }
}

module.exports = SocketHandler;
