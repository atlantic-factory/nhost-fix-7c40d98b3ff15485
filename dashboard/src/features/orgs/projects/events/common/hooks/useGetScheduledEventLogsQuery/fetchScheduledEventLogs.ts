import { formatWithArray } from 'node-pg-format';
import { fetchEventRows } from '@/features/orgs/projects/events/common/api/fetchEventRows';
import type { EventsSortOrder } from '@/features/orgs/projects/events/common/types';
import type {
  GetScheduledEventsArgsType,
  ScheduledEventLogEntry,
  ScheduledEventStatus,
} from '@/utils/hasura-api/generated/schemas';
import type { MetadataOperationOptions } from '@/utils/hasura-api/types';

const SCHEDULED_EVENTS_SQL = `SELECT row_to_json(events) FROM (
  SELECT * FROM %s
  WHERE status IN (%L) %s
  ORDER BY scheduled_time %s, id %s
  LIMIT %s OFFSET %s
) events`;

export interface FetchScheduledEventLogsVariables {
  args: {
    type: GetScheduledEventsArgsType;
    trigger_name?: string;
    status: ScheduledEventStatus[];
    order: EventsSortOrder;
    limit: number;
    offset: number;
  };
}

/**
 * This function fetches a page of cron or one-off scheduled events.
 *
 * @param appUrl - The URL of the app service.
 * @param adminSecret - The admin secret of the project.
 * @param args - The type, trigger, statuses, sort order and page of the events.
 * @returns The scheduled events of the requested page.
 *
 * The `get_scheduled_events` metadata operation can't sort, so this queries
 * the scheduled event tables of the metadata database, which is the database
 * of the `default` source, to sort the events by scheduled time across all
 * pages, not only within the current page.
 */
export default async function fetchScheduledEventLogs({
  appUrl,
  adminSecret,
  args,
}: MetadataOperationOptions &
  FetchScheduledEventLogsVariables): Promise<ScheduledEventLogEntry[]> {
  const isCron = args.type === 'cron';
  const table = isCron
    ? 'hdb_catalog.hdb_cron_events'
    : 'hdb_catalog.hdb_scheduled_events';
  const triggerFilter = isCron
    ? formatWithArray('AND trigger_name = %L', [args.trigger_name])
    : '';
  const direction = args.order === 'asc' ? 'ASC' : 'DESC';
  const sql = formatWithArray(SCHEDULED_EVENTS_SQL, [
    table,
    args.status,
    triggerFilter,
    direction,
    direction,
    args.limit,
    args.offset,
  ]);

  try {
    return await fetchEventRows<ScheduledEventLogEntry>({
      appUrl,
      adminSecret,
      source: 'default',
      sql,
    });
  } catch (error) {
    console.error(error);
    throw error;
  }
}
