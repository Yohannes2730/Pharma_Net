
/**
 * Socket.IO notification event names.
 */
export const NOTIFICATION_EVENTS = {
  NEW: 'notification:new',
  UNREAD_COUNT: 'notification:unread-count',
  READ: 'notification:read',
  READ_ALL: 'notification:read-all',
  DELETED: 'notification:deleted',
} as const;

/**
 * Socket.IO namespace.
 */
export const NOTIFICATIONS_NAMESPACE = '/notifications';

/**
 * Notification configuration.
 */
export const NOTIFICATION_CONFIG = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 50,
} as const;

/**
 * Outbox processing configuration.
 */
export const OUTBOX_CONFIG = {
  DEFAULT_MAX_ATTEMPTS: 5,
  RETRY_DELAY_MS: 5_000,
  PROCESSING_LOCK_TIMEOUT_MS: 60_000,
  BATCH_SIZE: 50,
} as const;

/**
 * Private Socket.IO room prefix.
 */
export const NOTIFICATION_ROOM_PREFIX = 'user:';
