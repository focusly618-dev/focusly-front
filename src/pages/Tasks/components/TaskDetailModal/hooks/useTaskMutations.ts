import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { UPDATE_WORKSPACE } from '@/pages/Workspace/Workspace.graphql';
import {
  refreshQueries,
  TASK_QUERIES,
  WORKSPACE_QUERIES,
} from '@/api/refreshQueries';
import { notify, handleMutationError } from '@/utils';
import { useTaskOperations } from '@/hooks/useTaskOperations';
import {
  deduplicateLinks,
  parseDuration,
  parseRealTime,
  getPriorityLevel,
  buildCreateTaskPayload,
  toCollaboratorInputs,
  toTimeLogInputs,
} from '@/pages/Tasks/components/TaskDetailModal/TaskDetailModal.utils';
import type {
  TaskData,
  UseTaskMutationsProps,
} from '../types/TaskDetailModal.types';
import type { PriorityType } from '../TaskDetailModal.utils';
import i18n from '@/i18n';

export const useTaskMutations = ({
  onSave,
  onClose,
  onDelete,
  initialTask,
  resetForm,
}: UseTaskMutationsProps) => {
  const [loadingSave, setLoadingSave] = useState(false);
  const {
    user,
    generateMeetLinkNow,
    executeCreateTask,
    executeUpdateTask,
    executeDeleteTask,
  } = useTaskOperations();

  const resolveGoogleMeet = async (
    state: TaskData & { shouldGenerateMeet?: boolean },
  ): Promise<{ meetLink: string | null; googleEventId?: string }> => {
    const needsMeet =
      state.shouldGenerateMeet ||
      (state.collaborators && state.collaborators.length > 0);
    if (!needsMeet) return { meetLink: null, googleEventId: undefined };

    const res = await generateMeetLinkNow(undefined, state);
    if (res) {
      return { meetLink: res.meetLink, googleEventId: res.googleEventId };
    }

    notify.warning({
      title: i18n.t('errors.ui.meetTitle'),
      description: i18n.t('errors.ui.meetSavedWithout'),
      duration: 4000,
    });
    return { meetLink: null, googleEventId: undefined };
  };

  const handleSave = async (
    state: TaskData & { color: string; shouldGenerateMeet?: boolean },
  ) => {
    if (!user?.id) return;
    setLoadingSave(true);

    try {
      const { meetLink, googleEventId } = await resolveGoogleMeet(state);

      const createInput = buildCreateTaskPayload({
        state,
        userId: user.id,
        meetLink,
        googleEventId,
        initialGoogleEventId: (initialTask as { google_event_id?: string })
          ?.google_event_id,
      });

      const data = await executeCreateTask(createInput);
      if (data?.createTask) {
        notify.success({
          title: 'Task created',
        });
        onSave(data.createTask);
        resetForm();
        onClose();
      }
    } catch (e) {
      handleMutationError(e, i18n.t('errors.ui.taskCreate'));
    } finally {
      setLoadingSave(false);
    }
  };

  const handleUpdate = async (
    state: TaskData & { color: string; shouldGenerateMeet?: boolean },
    shouldClose = true,
  ) => {
    if (!user || !initialTask?.id) return;
    setLoadingSave(true);
    const estimateTimer = state.duration
      ? parseDuration(state.duration)
      : initialTask.estimate_timer || 0;
    const priorityLevel = state.priority
      ? getPriorityLevel(state.priority as PriorityType)
      : initialTask.priority_level || 2;
    const realTimer =
      state.realTime !== undefined && state.realTime !== null
        ? parseRealTime(state.realTime)
        : initialTask.real_timer || 0;

    const taskColor =
      state.color ||
      (initialTask as { color?: string | undefined }).color ||
      '#3b82f6';

    const cleanDesc = (state.description || '')
      .replace(/\[COLOR:(.*?)\]/g, '')
      .replace(/\[START_DATE:(.*?)\]/g, '')
      .trim();

    const currentNotes = `${cleanDesc} [COLOR:${taskColor}]`;

    const currentDeadline: string = state.deadline
      ? !isNaN(state.deadline.getTime())
        ? state.deadline.toISOString()
        : ''
      : '';

    const startDate = currentDeadline ? new Date(currentDeadline) : null;
    const estimatedStartISO =
      startDate && !isNaN(startDate.getTime()) ? startDate.toISOString() : null;
    const estimatedEndISO =
      startDate && !isNaN(startDate.getTime())
        ? new Date(
            startDate.getTime() + (estimateTimer || 30) * 60000,
          ).toISOString()
        : null;

    // Define which fields to compare and how
    const configs: Record<
      string,
      {
        key: string;
        val: unknown;
        initial: unknown;
        isEqual?: (a: unknown, b: unknown) => boolean;
      }
    > = {
      title: { key: 'title', val: state.title, initial: initialTask.title },
      notes: {
        key: 'notes',
        val: currentNotes,
        initial: initialTask.notes,
      },
      status: { key: 'status', val: state.status, initial: initialTask.status },
      category: {
        key: 'category',
        val: state.category,
        initial: initialTask.category,
      },
      color: {
        key: 'color',
        val: taskColor,
        initial: (initialTask as { color?: string }).color,
      },
      estimate: {
        key: 'estimate_timer',
        val: estimateTimer,
        initial: initialTask.estimate_timer,
      },
      realTime: {
        key: 'real_timer',
        val: realTimer,
        initial: initialTask.real_timer,
      },
      deadline: {
        key: 'deadline',
        val: currentDeadline,
        initial: initialTask.deadline,
      },
      priority: {
        key: 'priority_level',
        val: priorityLevel,
        initial: initialTask.priority_level,
      },
      googleId: {
        key: 'google_event_id',
        val: (state as TaskData).google_event_id || initialTask.google_event_id,
        initial: initialTask.google_event_id,
      },
      tags: {
        key: 'tags',
        val: state.tags || [],
        initial: initialTask.tags || [],
        isEqual: (a, b) =>
          JSON.stringify([...(a as unknown[])].sort()) ===
          JSON.stringify([...(b as unknown[])].sort()),
      },
      links: {
        key: 'links',
        val: deduplicateLinks(state.links || []).map((l) => ({
          title: l.title,
          url: l.url,
        })),
        initial: (initialTask.links || []).map((l) => ({
          title: l.title,
          url: l.url,
        })),
        isEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
      },
      collaborators: {
        key: 'collaborators',
        val: toCollaboratorInputs(state.collaborators),
        initial: toCollaboratorInputs(initialTask.collaborators),
        isEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
      },
      timeLogs: {
        key: 'time_logs',
        val: toTimeLogInputs(state.time_logs),
        initial: toTimeLogInputs(initialTask.time_logs),
        isEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
      },
      subtasks: {
        key: 'subtasks',
        val: (state.subtasks || []).map((s) => ({
          id: s.id,
          title: s.title,
          completed: Boolean(s.completed),
          completed_at: s.completed_at || null,
          estimate_timer: s.estimate_timer || null,
        })),
        initial: (initialTask.subtasks || []).map((s) => ({
          id: s.id,
          title: s.title,
          completed: Boolean(s.completed),
          completed_at: s.completed_at || null,
          estimate_timer: s.estimate_timer || null,
        })),
        isEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
      },
      estimatedStartDate: {
        key: 'estimated_start_date',
        val: estimatedStartISO,
        initial: initialTask.estimated_start_date,
      },
      estimatedEndDate: {
        key: 'estimated_end_date',
        val: estimatedEndISO,
        initial: initialTask.estimated_end_date,
      },
    };

    const updateInput: Record<string, unknown> = { id: initialTask.id };
    let hasChanges = false;

    Object.values(configs).forEach(({ key, val, initial, isEqual }) => {
      const areEqual = isEqual ? isEqual(initial, val) : initial === val;
      if (!areEqual && val !== undefined) {
        updateInput[key] = val;
        hasChanges = true;
      }
    });

    if (!hasChanges) {
      if (shouldClose) onClose();
      setLoadingSave(false);
      return;
    }

    try {
      const data = await executeUpdateTask(updateInput, TASK_QUERIES);
      if (data?.updateTask) {
        notify.success({
          title: 'Task updated',
        });
        onSave(data.updateTask);
        resetForm();
        if (shouldClose) onClose();
      }
    } catch (e) {
      handleMutationError(e, i18n.t('errors.ui.taskUpdate'));
    }
    setLoadingSave(false);
  };

  /** True once the task is gone (errors are reported here). */
  const handleDelete = async (): Promise<boolean> => {
    if (!initialTask?.id) return false;

    if (onDelete) {
      await onDelete(initialTask.id);
      return true;
    }

    try {
      await executeDeleteTask(initialTask.id, {
        googleEventId: initialTask.google_event_id,
        isGoogleTask: initialTask.source === 'google',
      });

      resetForm();
      onClose();
      return true;
    } catch (e: unknown) {
      if (e instanceof Error && !e.message.includes('not found')) {
        handleMutationError(e, i18n.t('errors.ui.taskDelete'));
      } else if (!(e instanceof Error)) {
        handleMutationError(e, i18n.t('errors.ui.taskDelete'));
      }
      return false;
    }
  };

  const [updateWorkspaceMutation] = useMutation(UPDATE_WORKSPACE);

  const handleRemoveWorkspace = async (workspaceId: string) => {
    try {
      await updateWorkspaceMutation({
        variables: {
          updateWorkspaceInput: {
            id: workspaceId,
            taskId: null,
          },
        },
      });
      await refreshQueries([...TASK_QUERIES, ...WORKSPACE_QUERIES]);
      notify.success({
        title: 'Workspace unlinked',
      });
    } catch (error) {
      handleMutationError(error, i18n.t('errors.ui.workspaceUnlink'));
    }
  };

  return {
    handleSave,
    handleUpdate,
    handleDelete,
    handleRemoveWorkspace,
    generateMeetLinkNow,
    loadingSave,
  };
};
