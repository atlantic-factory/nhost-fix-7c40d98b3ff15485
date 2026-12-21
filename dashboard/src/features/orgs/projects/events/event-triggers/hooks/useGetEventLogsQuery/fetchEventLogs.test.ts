import { vi } from 'vitest';
import fetchEventLogs from './fetchEventLogs';

const appUrl = 'https://local.hasura.local.nhost.run';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fetchEventLogs', () => {
  it('sorts the event logs of the trigger oldest first across all pages', async () => {
    const event = {
      id: 'event-1',
      trigger_name: 'user_created',
      created_at: '2024-01-01T00:00:00+00:00',
    };
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          result_type: 'TuplesOk',
          result: [['row_to_json'], [JSON.stringify(event)]],
        }),
        { status: 200 },
      ),
    );

    const events = await fetchEventLogs({
      appUrl,
      adminSecret: 'admin-secret',
      args: {
        name: 'user_created',
        source: 'default',
        limit: 10,
        offset: 20,
        order: 'asc',
      },
    });

    const init = fetchSpy.mock.calls[0]?.[1];
    const { type, args } = JSON.parse(init?.body as string);

    expect(events).toEqual([event]);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(`${appUrl}/v2/query`);
    expect(type).toBe('run_sql');
    expect(args).toMatchObject({ source: 'default', read_only: true });
    expect(args.sql).toContain("WHERE trigger_name = 'user_created'");
    expect(args.sql).toContain(
      'ORDER BY event_log.created_at ASC, event_log.id ASC',
    );
    expect(args.sql).toContain('LIMIT 10 OFFSET 20');
  });
});
