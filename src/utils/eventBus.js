const events = require('events');

class EventBus extends events.EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(50); // Increase default limit
    
    // Log all events in development
    if (process.env.NODE_ENV !== 'production') {
      this.on('newListener', (event, listener) => {
        console.log(`📡 Event listener added for: ${event}`);
      });
    }
  }

  // Emit event with error handling
  safeEmit(event, data) {
    try {
      this.emit(event, data);
      console.log(`🚀 Event emitted: ${event}`, data ? Object.keys(data) : 'no data');
    } catch (error) {
      console.error(`❌ Error emitting event ${event}:`, error);
    }
  }

  // Batch emit multiple events
  emitBatch(events) {
    events.forEach(({ event, data }) => {
      this.safeEmit(event, data);
    });
  }

  // Promise-based event waiting
  waitForEvent(event, timeout = 5000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.removeListener(event, listener);
        reject(new Error(`Event ${event} timeout after ${timeout}ms`));
      }, timeout);

      const listener = (data) => {
        clearTimeout(timer);
        resolve(data);
      };

      this.once(event, listener);
    });
  }
}

// Create singleton instance
const eventBus = new EventBus();

// Define event types
const EVENTS = {
  // Settings events
  SETTINGS_UPDATED: 'settings.updated',
  SETTINGS_CACHE_INVALIDATED: 'settings.cache.invalidated',
  
  // Menu events
  MENU_CREATED: 'menu.created',
  MENU_UPDATED: 'menu.updated',
  MENU_DELETED: 'menu.deleted',
  MENU_REORDERED: 'menu.reordered',
  
  // Content events
  CONTENT_CREATED: 'content.created',
  CONTENT_UPDATED: 'content.updated',
  CONTENT_PUBLISHED: 'content.published',
  CONTENT_UNPUBLISHED: 'content.unpublished',
  CONTENT_DELETED: 'content.deleted',
  CONTENT_SCHEDULED: 'content.scheduled',
  
  // Media events
  MEDIA_UPLOADED: 'media.uploaded',
  MEDIA_UPDATED: 'media.updated',
  MEDIA_DELETED: 'media.deleted',
  
  // Taxonomy events
  CATEGORY_CREATED: 'category.created',
  CATEGORY_UPDATED: 'category.updated',
  CATEGORY_DELETED: 'category.deleted',
  TAG_CREATED: 'tag.created',
  TAG_UPDATED: 'tag.updated',
  TAG_DELETED: 'tag.deleted',
  
  // Block events
  BLOCK_CREATED: 'block.created',
  BLOCK_UPDATED: 'block.updated',
  BLOCK_DELETED: 'block.deleted',
  BLOCK_REORDERED: 'block.reordered',
  
  // Redirect events
  REDIRECT_CREATED: 'redirect.created',
  REDIRECT_UPDATED: 'redirect.updated',
  REDIRECT_DELETED: 'redirect.deleted',
  
  // Announcement events
  ANNOUNCEMENT_CREATED: 'announcement.created',
  ANNOUNCEMENT_UPDATED: 'announcement.updated',
  ANNOUNCEMENT_DELETED: 'announcement.deleted',
  ANNOUNCEMENT_EXPIRED: 'announcement.expired',
  
  // Support events
  SUPPORT_TICKET_CREATED: 'support.ticket.created',
  SUPPORT_TICKET_UPDATED: 'support.ticket.updated',
  SUPPORT_TICKET_ASSIGNED: 'support.ticket.assigned',
  SUPPORT_TICKET_STATUS_CHANGED: 'support.ticket.status_changed',
  
  // User events
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  USER_LOGIN: 'user.login',
  USER_LOGOUT: 'user.logout',
  
  // Cache events
  CACHE_INVALIDATED: 'cache.invalidated',
  CACHE_CLEARED: 'cache.cleared',
  
  // System events
  SYSTEM_MAINTENANCE_START: 'system.maintenance.start',
  SYSTEM_MAINTENANCE_END: 'system.maintenance.end',
  SYSTEM_BACKUP_COMPLETED: 'system.backup.completed',
  
  // Real-time events (for WebSocket)
  REALTIME_UPDATE: 'realtime.update'
};

// Event data helpers
const createEventData = (type, data, userId = null, metadata = {}) => ({
  type,
  data,
  userId,
  timestamp: new Date().toISOString(),
  metadata: {
    ...metadata,
    source: 'server',
    version: process.env.npm_package_version || '1.0.0'
  }
});

// High-level event emitters
const emitSettingsUpdate = (settings, userId, changes = {}) => {
  const eventData = createEventData(EVENTS.SETTINGS_UPDATED, {
    settings: {
      _id: settings._id,
      version: settings.version,
      siteName: settings.siteName,
      lastModified: settings.updatedAt
    },
    changes
  }, userId);
  
  eventBus.safeEmit(EVENTS.SETTINGS_UPDATED, eventData);
  eventBus.safeEmit(EVENTS.CACHE_INVALIDATED, { keys: ['settings:*'] });
  eventBus.safeEmit(EVENTS.REALTIME_UPDATE, { event: 'settings-updated', data: eventData });
  
  // If social links were updated, emit specific social links event
  if (changes.socialLinks) {
    emitSocialLinksUpdate(changes.socialLinks, userId, Object.keys(changes.socialLinks));
  }
};

const emitSocialLinksUpdate = (socialLinks, userId, platformsChanged = []) => {
  const eventData = createEventData('SOCIAL_LINKS_UPDATE', {
    socialLinks,
    platformsChanged,
    timestamp: new Date().toISOString()
  }, userId);
  
  eventBus.safeEmit('SOCIAL_LINKS_UPDATE', eventData);
  eventBus.safeEmit(EVENTS.CACHE_INVALIDATED, { keys: ['social:*', 'settings:social*'] });
  eventBus.safeEmit(EVENTS.REALTIME_UPDATE, { 
    event: 'social-links-updated', 
    data: { 
      socialLinks, 
      platformsChanged,
      version: Date.now(),
      updatedBy: userId 
    } 
  });
  
  console.log(`🔗 Social Links Updated by user ${userId} - Platforms: ${platformsChanged.join(', ')}`);
};

const emitContentPublish = (content, userId) => {
  const eventData = createEventData(EVENTS.CONTENT_PUBLISHED, {
    content: {
      _id: content._id,
      type: content.constructor.modelName,
      title: content.title,
      slug: content.slug,
      status: content.status
    }
  }, userId);
  
  eventBus.safeEmit(EVENTS.CONTENT_PUBLISHED, eventData);
  eventBus.safeEmit(EVENTS.CACHE_INVALIDATED, { 
    keys: [`${content.constructor.modelName.toLowerCase()}:${content.slug}`, `${content.constructor.modelName.toLowerCase()}:*`] 
  });
  eventBus.safeEmit(EVENTS.REALTIME_UPDATE, { event: 'content-published', data: eventData });
};

const emitMenuUpdate = (menu, userId, action = 'updated') => {
  const eventType = action === 'created' ? EVENTS.MENU_CREATED : 
                   action === 'deleted' ? EVENTS.MENU_DELETED : 
                   EVENTS.MENU_UPDATED;
  
  const eventData = createEventData(eventType, {
    menu: {
      _id: menu._id,
      name: menu.name,
      location: menu.location,
      items: menu.items?.length || 0
    }
  }, userId);
  
  eventBus.safeEmit(eventType, eventData);
  eventBus.safeEmit(EVENTS.CACHE_INVALIDATED, { keys: ['menu:*'] });
  eventBus.safeEmit(EVENTS.REALTIME_UPDATE, { event: 'menu-updated', data: eventData });
};

const emitMediaUpdate = (media, userId, action = 'uploaded') => {
  const eventType = action === 'uploaded' ? EVENTS.MEDIA_UPLOADED :
                   action === 'deleted' ? EVENTS.MEDIA_DELETED :
                   EVENTS.MEDIA_UPDATED;
  
  const eventData = createEventData(eventType, {
    media: {
      _id: media._id,
      filename: media.filename,
      originalName: media.originalName,
      size: media.size,
      mimeType: media.mimeType
    }
  }, userId);
  
  eventBus.safeEmit(eventType, eventData);
  eventBus.safeEmit(EVENTS.CACHE_INVALIDATED, { keys: ['media:*'] });
  eventBus.safeEmit(EVENTS.REALTIME_UPDATE, { event: 'media-updated', data: eventData });
};

const buildTicketPayload = (ticket) => ({
  id: ticket.id,
  ticketNumber: ticket.ticketNumber,
  status: ticket.status,
  priority: ticket.priority,
  category: ticket.category,
  platform: ticket.platform,
  subject: ticket.subject,
  assignedTo: ticket.assignedTo,
  userId: ticket.userId,
  updatedAt: ticket.updatedAt,
  createdAt: ticket.createdAt
});

const emitSupportTicketCreated = (ticket, userId, metadata = {}) => {
  const eventData = createEventData(EVENTS.SUPPORT_TICKET_CREATED, {
    ticket: buildTicketPayload(ticket)
  }, userId, metadata);

  eventBus.safeEmit(EVENTS.SUPPORT_TICKET_CREATED, eventData);
  eventBus.safeEmit(EVENTS.REALTIME_UPDATE, { event: 'support-ticket-created', data: eventData });
};

const emitSupportTicketUpdated = (ticket, userId, changes = {}) => {
  const eventData = createEventData(EVENTS.SUPPORT_TICKET_UPDATED, {
    ticket: buildTicketPayload(ticket),
    changes
  }, userId, changes.metadata || {});

  eventBus.safeEmit(EVENTS.SUPPORT_TICKET_UPDATED, eventData);

  if (changes.assignedTo) {
    eventBus.safeEmit(EVENTS.SUPPORT_TICKET_ASSIGNED, {
      ...eventData,
      data: {
        ticket: buildTicketPayload(ticket),
        assignedTo: changes.assignedTo
      }
    });
  }

  if (changes.status) {
    eventBus.safeEmit(EVENTS.SUPPORT_TICKET_STATUS_CHANGED, {
      ...eventData,
      data: {
        ticket: buildTicketPayload(ticket),
        status: changes.status
      }
    });
  }

  eventBus.safeEmit(EVENTS.REALTIME_UPDATE, { event: 'support-ticket-updated', data: eventData });
};

const emitUserActivity = (user, action, metadata = {}) => {
  const eventData = createEventData(`user.${action}`, {
    user: {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role
    }
  }, user._id, metadata);
  
  eventBus.safeEmit(`user.${action}`, eventData);
};

// Cache invalidation helper
const invalidateCache = (patterns) => {
  const keys = Array.isArray(patterns) ? patterns : [patterns];
  eventBus.safeEmit(EVENTS.CACHE_INVALIDATED, { keys });
};

// Cleanup function for graceful shutdown
const cleanup = () => {
  eventBus.removeAllListeners();
};

process.on('SIGTERM', cleanup);
process.on('SIGINT', cleanup);

module.exports = {
  eventBus,
  EVENTS,
  createEventData,
  emitSettingsUpdate,
  emitSocialLinksUpdate,
  emitContentPublish,
  emitMenuUpdate,
  emitMediaUpdate,
  emitSupportTicketCreated,
  emitSupportTicketUpdated,
  emitUserActivity,
  invalidateCache,
  cleanup
};