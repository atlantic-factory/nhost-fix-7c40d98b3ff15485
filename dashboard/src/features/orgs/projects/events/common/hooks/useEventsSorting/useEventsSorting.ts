import type { SortingState } from '@tanstack/react-table';
import { useState } from 'react';
import type { EventsSortOrder } from '@/features/orgs/projects/events/common/types';

/**
 * This hook holds the sorting of an events table, newest first by default,
 * and the order to request the events in, so the events are sorted across all
 * pages instead of only on the current page.
 *
 * @param columnId - ID of the column the events are sorted by.
 * @returns The sorting state of the table and the order of the events.
 */
export default function useEventsSorting(columnId: string) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: columnId, desc: true },
  ]);

  const order: EventsSortOrder = sorting[0]?.desc === false ? 'asc' : 'desc';

  return { sorting, setSorting, order };
}
