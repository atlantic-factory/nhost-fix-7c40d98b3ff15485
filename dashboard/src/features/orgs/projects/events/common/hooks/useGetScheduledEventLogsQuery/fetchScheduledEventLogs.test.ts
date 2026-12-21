import { vi } from 'vitest';
import fetchScheduledEventLogs from './fetchScheduledEventLogs';

const appUrl = 'https://local.hasura.local.nhost.run';

function mockRunSqlResponse(rows: unknown[]) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({
        result_type: 'TuplesOk',
        result: [['row_to_json'], ...rows.map((row) => [JSON.stringify(row)])],
      }),
      { status: 200 },
    ),
  );
}

function getRunSqlRequest(fetchSpy: ReturnType<typeof mockRunSqlResponse>) {
  const init = fetchSpy.mock.calls[0]?.[1];
  return JSON.parse(init?.body as string);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fetchScheduledEventLogs', () => {
  it('sorts the events of a cron trigger oldest first across all pages', async () => {
    const event = {
      id: 'event-1',
      trigger_name: 'daily_report',
      scheduled_time: '2024-01-01T00:00:00+00:00',
    };
    const fetchSpy = mockRunSqlResponse([event]);

    const events = await fetchScheduledEventLogs({
      appUrl,
      adminSecret: 'admin-secret',
      args: {
        type: 'cron',
        trigger_name: 'daily_report',
        status: ['scheduled'],
        order: 'asc',
        limit: 10,
        offset: 20,
      },
    });

    const { type, args } = getRunSqlRequest(fetchSpy);

    expect(events).toEqual([event]);
    expect(type).toBe('run_sql');
    expect(args).toMatchObject({ source: 'default', read_only: true });
    expect(args.sql).toContain('FROM hdb_catalog.hdb_cron_events');
    expect(args.sql).toContain(
      "WHERE status IN ('scheduled') AND trigger_name = 'daily_report'",
    );
    expect(args.sql).toContain('ORDER BY scheduled_time ASC, id ASC');
    expect(args.sql).toContain('LIMIT 10 OFFSET 20');
  });

  it('sorts one-off events newest first without a trigger filter', async () => {
    const fetchSpy = mockRunSqlResponse([]);

    await fetchScheduledEventLogs({
      appUrl,
      adminSecret: 'admin-secret',
      args: {
        type: 'one_off',
        status: ['delivered'],
        order: 'desc',
        limit: 10,
        offset: 0,
      },
    });

    const { args } = getRunSqlRequest(fetchSpy);

    expect(args.sql).toContain('FROM hdb_catalog.hdb_scheduled_events');
    expect(args.sql).not.toContain('trigger_name');
    expect(args.sql).toContain('ORDER BY scheduled_time DESC, id DESC');
    expect(args.sql).toContain('LIMIT 10 OFFSET 0');
  });
});
