import { formatWithArray } from 'node-pg-format';
import { fetchEventRows } from '@/features/orgs/projects/events/common/api/fetchEventRows';
import type { EventsSortOrder } from '@/features/orgs/projects/events/common/types';
import type {
  EventLogEntry,
  GetEventLogsArgs,
} from '@/utils/hasura-api/generated/schemas';
import type { MetadataOperationOptions } from '@/utils/hasura-api/types';

const EVENT_LOGS_SQL = `SELECT row_to_json(events) FROM (
  SELECT id, schema_name, table_name, trigger_name, payload, delivered, error,
    tries, created_at AT TIME ZONE 'UTC' AS created_at, locked,
    next_retry_at AT TIME ZONE 'UTC' AS next_retry_at, archived
  FROM hdb_catalog.event_log
  WHERE trigger_name = %L
  ORDER BY event_log.created_at %s, event_log.id %s
  LIMIT %s OFFSET %s
) events`;

/**
 * This function fetches the event logs for a given event trigger.
 *
 * @param appUrl - The URL of the app service.
 * @param adminSecret - The admin secret of the project.
 * @param args - The trigger, source, page and sort order of the event logs.
 * @returns The event logs for the given event trigger.
 *
 * The `pg_get_event_logs` metadata operation can't sort, so this queries
 * `hdb_catalog.event_log` directly to sort the event logs by creation time
 * across all pages, not only within the current page. The table stores its
 * timestamps in UTC without a time zone, so they are returned as UTC.
 */

export interface FetchEventLogsVariables {
  args: GetEventLogsArgs & { order: EventsSortOrder };
}

export default async function fetchEventLogs({
  appUrl,
  adminSecret,
  args,
}: MetadataOperationOptions &
  FetchEventLogsVariables): Promise<EventLogEntry[]> {
  const direction = args.order === 'asc' ? 'ASC' : 'DESC';
  const sql = formatWithArray(EVENT_LOGS_SQL, [
    args.name,
    direction,
    direction,
    args.limit ?? 100,
    args.offset ?? 0,
  ]);

  try {
    return await fetchEventRows<EventLogEntry>({
      appUrl,
      adminSecret,
      source: args.source ?? 'default',
      sql,
    });
  } catch (error) {
    console.error(error);
    throw error;
  }
}
