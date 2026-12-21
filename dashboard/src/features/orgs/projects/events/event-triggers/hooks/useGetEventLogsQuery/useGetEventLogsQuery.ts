import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { useAdminApiTarget } from '@/features/orgs/projects/common/hooks/useAdminApiTarget';
import type { EventsSortOrder } from '@/features/orgs/projects/events/common/types';
import { useProject } from '@/features/orgs/projects/hooks/useProject';
import type {
  EventLogEntry,
  GetEventLogsArgs,
} from '@/utils/hasura-api/generated/schemas';
import fetchEventLogs from './fetchEventLogs';

type EventLogsQueryKey = readonly [
  'get-event-logs',
  string,
  string,
  number,
  number,
  EventsSortOrder,
];

export interface UseGetEventLogsQueryOptions {
  /**
   * Props passed to the underlying query hook.
   */
  queryOptions?: Omit<
    UseQueryOptions<
      EventLogEntry[],
      unknown,
      EventLogEntry[],
      EventLogsQueryKey
    >,
    'queryKey' | 'queryFn'
  >;
}

/**
 * This hook is a wrapper around a fetch call that gets all the event logs for a given event trigger.
 *
 * @param args - Arguments for the query.
 * @param args.name - Name of the event trigger to get the event logs for
 * @param args.source - Name of the source database of the trigger
 * @param args.limit - Maximum number of event logs to be returned in one API call
 * @param args.offset - Offset for the query
 * @param args.status - Status of the event logs to be fetched. If not provided, all types of status are included
 * @param args.order - Sort order of the event logs by creation time, newest first by default
 * @returns The result of the query.
 */
export default function useGetEventLogsQuery(
  args: GetEventLogsArgs & { order?: EventsSortOrder },
  { queryOptions }: UseGetEventLogsQueryOptions = {},
) {
  const { project, loading } = useProject();
  const adminApi = useAdminApiTarget();

  const query = useQuery({
    queryKey: [
      'get-event-logs',
      args.name,
      args.source ?? 'default',
      args.limit ?? 100,
      args.offset ?? 0,
      args.order ?? 'desc',
    ] as const,
    queryFn: () => {
      const appUrl = adminApi!.appUrl;

      const adminSecret = adminApi!.adminSecret;

      return fetchEventLogs({
        appUrl,
        adminSecret,
        args: { ...args, order: args.order ?? 'desc' },
      });
    },
    ...queryOptions,
    enabled: !!(
      project?.subdomain &&
      project?.region &&
      project?.config?.hasura.adminSecret &&
      args.name &&
      queryOptions?.enabled !== false &&
      !loading
    ),
  });

  return query;
}
