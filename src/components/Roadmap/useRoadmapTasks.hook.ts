import { useMemo } from 'react';
import { useQuery } from '@apollo/client';
import { useTranslation } from 'react-i18next';
import { ROADMAP_TASKS } from './roadmap.graphql';
import { taskToRoadmapItem, type RoadmapTaskData } from './roadmap.adapters';
import type { RoadmapWindow } from './roadmap.types';
import { toDayKey } from './roadmap.utils';

/** Every task with a date on the window's days, projects' included. */
export const useRoadmapTasks = (win: RoadmapWindow, projectId?: string) => {
  const { t } = useTranslation();
  const { data, previousData, loading, error, refetch } = useQuery(
    ROADMAP_TASKS,
    {
      variables: {
        start: toDayKey(win.start),
        end: toDayKey(win.end),
        projectId: projectId ?? null,
      },
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
    },
  );

  // While another window loads, the last one stays on screen
  const roadmap = (data ?? previousData)?.roadmap as
    | { tasks: RoadmapTaskData[]; undatedCount: number }
    | undefined;
  const noProject = t('roadmap.noProject');
  const items = useMemo(
    () =>
      (roadmap?.tasks ?? []).map((task) => taskToRoadmapItem(task, noProject)),
    [roadmap, noProject],
  );

  return {
    items,
    undatedCount: roadmap?.undatedCount ?? 0,
    loading,
    firstLoad: loading && !roadmap,
    error,
    refetch,
  };
};
