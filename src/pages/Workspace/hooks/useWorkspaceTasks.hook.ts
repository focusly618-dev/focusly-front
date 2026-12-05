import {
  refreshQueries,
  TASK_QUERIES,
  WORKSPACE_QUERIES,
} from '@/api/refreshQueries';
import { useState, useMemo, useEffect } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { GET_TASKS_TITLES, UPDATE_TASK } from '@/pages/Tasks/Tasks.graphql';
import type { TaskSearchItems } from '../workspace.types';
import type { TaskResponse } from '@/api/Tasks/apiTaskTypes';
import { mapResponseToTask } from '@/api/Tasks/taskMapper';
import { handleMutationError } from '@/utils';
import i18n from '@/i18n';

interface UseWorkspaceTasksProps {
  userId?: string;
  onTaskSelect?: (taskId: string | undefined) => void;
}

const LIMIT = 24;

export const useWorkspaceTasks = ({
  userId,
  onTaskSelect,
}: UseWorkspaceTasksProps) => {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const {
    data: rawTasksData,
    loading: isLoading,
    error,
    fetchMore,
  } = useQuery(GET_TASKS_TITLES, {
    skip: !userId,
    fetchPolicy: 'cache-and-network',
    variables: {
      userId,
      limit: LIMIT,
      offset: 0,
    },
  });

  useEffect(() => {
    if (rawTasksData?.tasks) {
      if (rawTasksData.tasks.length < LIMIT) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setHasMore(false);
      }
    }
  }, [rawTasksData, userId]);

  useEffect(() => {
    if (error) {
      handleMutationError(error, i18n.t('errors.ui.tasksLoad'));
    }
  }, [error]);

  const [updateTaskMutation] = useMutation(UPDATE_TASK);

  const tasksData = useMemo(() => {
    if (!rawTasksData?.tasks) return undefined;

    return {
      tasks: rawTasksData.tasks.map(
        (t: TaskResponse) => mapResponseToTask(t) as unknown as TaskSearchItems,
      ),
      total: rawTasksData.tasks.length,
      hasMore,
    };
  }, [rawTasksData, hasMore]);

  const loadMore = async () => {
    if (!tasksData || isLoading || !hasMore) return;

    try {
      await fetchMore({
        variables: {
          userId,
          limit: LIMIT,
          offset: tasksData.tasks.length,
        },
        updateQuery: (prev, { fetchMoreResult }) => {
          if (
            !fetchMoreResult ||
            !fetchMoreResult.tasks ||
            fetchMoreResult.tasks.length === 0
          ) {
            setHasMore(false);
            return prev;
          }

          if (fetchMoreResult.tasks.length < LIMIT) {
            setHasMore(false);
          }

          return {
            tasks: [...prev.tasks, ...fetchMoreResult.tasks],
          };
        },
      });
    } catch (e) {
      console.error('Error fetching more tasks in loadMore:', e);
    }
  };

  const selectTask = useMemo(() => {
    if (!tasksData?.tasks || !selectedTaskId) return null;

    return (
      tasksData.tasks.find((t: TaskSearchItems) => t.id === selectedTaskId) ??
      null
    );
  }, [tasksData, selectedTaskId]);

  const handleSelectTask = (selectedTask: TaskSearchItems | null) => {
    setSelectedTaskId(selectedTask?.id || null);
    onTaskSelect?.(selectedTask?.id);
  };

  const handleUpdateTask = async (
    taskId: string,
    updates: Partial<TaskSearchItems>,
  ) => {
    try {
      await updateTaskMutation({
        variables: {
          updateTaskInput: {
            id: taskId,
            ...updates,
          },
        },
      });
      await refreshQueries([
        ...WORKSPACE_QUERIES,
        'GetWorkspaceById',
        ...TASK_QUERIES,
      ]);
    } catch (error) {
      handleMutationError(error, i18n.t('errors.ui.taskUpdate'));
    }
  };

  return {
    tasksData,
    isLoading,
    selectTask,
    handleSelectTask,
    handleUpdateTask,
    loadMore,
  };
};
