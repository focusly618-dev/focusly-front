import { useMutation } from '@apollo/client';
import { dateInputToISO } from '@/pages/Projects/components/ProjectTasks/projectTaskDates';
import { UPDATE_TASK_DATES } from './roadmap.graphql';
import type { RoadmapDates } from './roadmap.types';

/** Saves a task's roadmap days; only the ones that changed are sent, so an
 * untouched deadline keeps its time. The task's lists update from the cache;
 * `refetch` names the queries whose membership can change with the dates. */
export const useRoadmapDates = (refetch: string[] = ['RoadmapTasks']) => {
  const [mutate] = useMutation(UPDATE_TASK_DATES, { refetchQueries: refetch });

  return async (id: string, changes: Partial<RoadmapDates>) => {
    const input: Record<string, unknown> = { id };
    if (changes.start !== undefined) {
      input.start_date = changes.start ? dateInputToISO(changes.start) : null;
    }
    if (changes.due !== undefined) {
      input.deadline = changes.due ? dateInputToISO(changes.due) : null;
    }
    await mutate({ variables: { input } });
  };
};
