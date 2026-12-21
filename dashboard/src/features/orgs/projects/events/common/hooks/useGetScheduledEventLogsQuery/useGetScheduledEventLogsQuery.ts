import {
  type DistributiveOmit,
  type UseQueryOptions,
  useQuery,
} from '@tanstack/react-query';
import { useAdminApiTarget } from '@/features/orgs/projects/common/hooks/useAdminApiTarget';
import type {
  EventsSection,
  EventsSortOrder,
} from '@/features/orgs/projects/events/common/types';
import { useProject } from '@/features/orgs/projects/hooks/useProject';
import type {
  GetScheduledEventsArgs,
  GetScheduledEventsArgsType,
  ScheduledEventLogEntry,
  ScheduledEventStatus,
} from '@/utils/hasura-api/generated/schemas';
import fetchScheduledEventLogs from './fetchScheduledEventLogs';

type ScheduledEventLogsQueryKey = readonly [
  'get-scheduled-event-logs',
  string | undefined,
  GetScheduledEventsArgsType,
  string | undefined,
  EventsSection,
  EventsSortOrder,
  number,
  number,
];

export interface UseGetScheduledEventLogsQueryOptions {
  /**
   * Props passed to the underlying query hook.
   */
  queryOptions?: Omit<
    UseQueryOptions<
      ScheduledEventLogEntry[],
      unknown,
      ScheduledEventLogEntry[],
      ScheduledEventLogsQueryKey
    >,
    'queryKey' | 'queryFn'
  >;
}

type BaseArgs = DistributiveOmit<
  GetScheduledEventsArgs,
  'type' | 'trigger_name'
> & {
  eventLogsSection: EventsSection;
  order?: EventsSortOrder;
};

type UseGetScheduledEventLogsQueryArgs =
  | (BaseArgs & { type: 'cron'; trigger_name: string })
  | (BaseArgs & { type: 'one_off' });

/**
 * This hook is a wrapper around a fetch call that gets the event logs for a given scheduled event.
 *
 * @param args - Arguments for the query.
 * @param args.type - Type of the scheduled event, either 'cron' or 'one_off'
 * @param args.trigger_name - Name of the cron trigger to get the event logs for
 * @param args.limit - Maximum number of event logs to be returned in one API call
 * @param args.offset - Offset for the query
 * @param args.order - Sort order of the event logs by scheduled time, newest first by default
 * @returns The result of the query.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: existing violation; split this function when you change it. Never add new suppressions for this rule.
export default function useGetScheduledEventLogsQuery(
  args: UseGetScheduledEventLogsQueryArgs,
  { queryOptions }: UseGetScheduledEventLogsQueryOptions = {},
) {
  const { project, loading } = useProject();
  const adminApi = useAdminApiTarget();

  let status: ScheduledEventStatus[];
  switch (args.eventLogsSection) {
    case 'scheduled':
      status = ['scheduled'];
      break;
    case 'failed':
      status = ['error', 'dead'];
      break;
    case 'processed':
      status = ['delivered', 'error', 'dead'];
      break;
    case 'all':
      status = ['scheduled', 'delivered', 'error', 'dead', 'locked'];
      break;
    default: {
      const exhaustive: never = args.eventLogsSection;
      throw new Error(`Unexpected events section: ${exhaustive}`);
    }
  }

  const query = useQuery<
    ScheduledEventLogEntry[],
    unknown,
    ScheduledEventLogEntry[],
    ScheduledEventLogsQueryKey
  >({
    queryKey: [
      'get-scheduled-event-logs',
      project?.subdomain,
      args.type,
      args.type === 'cron' ? args.trigger_name : undefined,
      args.eventLogsSection,
      args.order ?? 'desc',
      args.limit ?? 100,
      args.offset ?? 0,
    ] as const,
    queryFn: () => {
      const appUrl = adminApi!.appUrl;

      const adminSecret = adminApi!.adminSecret;

      return fetchScheduledEventLogs({
        appUrl,
        adminSecret,
        args: {
          type: args.type,
          order: args.order ?? 'desc',
          limit: args.limit ?? 100,
          offset: args.offset ?? 0,
          ...(args.type === 'cron' ? { trigger_name: args.trigger_name } : {}),
          status,
        },
      });
    },
    ...queryOptions,
    enabled: !!(
      project?.subdomain &&
      project?.region &&
      project?.config?.hasura.adminSecret &&
      (args.type === 'one_off' || args.trigger_name) &&
      queryOptions?.enabled !== false &&
      !loading
    ),
  });

  return query;
}
