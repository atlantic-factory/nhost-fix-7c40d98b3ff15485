import { customFetch } from '@/utils/hasura-api/customFetch';
import type { MetadataOperationOptions } from '@/utils/hasura-api/types';

interface RunSqlResponse {
  data: {
    result?: [string][] | null;
    error?: string;
  };
  status: number;
}

export interface FetchEventRowsOptions extends MetadataOperationOptions {
  source: string;
  sql: string;
}

/**
 * This function runs a read-only SQL query that selects a single
 * `row_to_json` column and returns the parsed rows. The metadata operations
 * that list events can't sort them, so the events pages query the event
 * tables directly to sort them across all pages.
 *
 * @param appUrl - The URL of the app service.
 * @param adminSecret - The admin secret of the project.
 * @param source - The source database to run the query on.
 * @param sql - The query to run.
 * @returns The parsed rows.
 */
export default async function fetchEventRows<TRow>({
  appUrl,
  adminSecret,
  source,
  sql,
}: FetchEventRowsOptions): Promise<TRow[]> {
  const response = await customFetch<RunSqlResponse>(`${appUrl}/v2/query`, {
    adminSecret,
    method: 'POST',
    body: JSON.stringify({
      type: 'run_sql',
      args: { source, sql, read_only: true },
    }),
  });

  if (response.status !== 200) {
    throw new Error(response.data.error);
  }

  const [, ...rows] = response.data.result ?? [];

  return rows.map(([row]) => JSON.parse(row) as TRow);
}
