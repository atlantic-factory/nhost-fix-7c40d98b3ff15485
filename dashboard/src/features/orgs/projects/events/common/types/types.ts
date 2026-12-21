/**
 * Filters applied on event logs list for cron triggers and one-offs
 */
export type EventsSection = 'scheduled' | 'processed' | 'failed' | 'all';

/**
 * Direction in which event logs are sorted by their scheduled or creation time
 */
export type EventsSortOrder = 'asc' | 'desc';
