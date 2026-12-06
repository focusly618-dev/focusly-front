import { getCalendarDay } from '@/pages/Projects/components/ProjectTasks/projectTaskDates';
import type { ProjectTaskItemData } from '@/pages/Projects/components/ProjectTasks/projectTasks.types';
import type { RoadmapItem } from './roadmap.types';
import { NO_GROUP } from './roadmap.utils';

const progressOf = (subtasks?: { completed?: boolean | null }[] | null) =>
  subtasks && subtasks.length > 0
    ? subtasks.filter((s) => s.completed).length / subtasks.length
    : null;

export interface RoadmapTaskData {
  id: string;
  title?: string | null;
  status?: string | null;
  start_date?: string | null;
  deadline?: string | null;
  project_id?: string | null;
  subtasks?: { completed?: boolean | null }[] | null;
  project?: { id: string; name?: string | null; color?: string | null } | null;
}

/** A task from the roadmap query, in a row per project. */
export const taskToRoadmapItem = (
  task: RoadmapTaskData,
  noProjectLabel: string,
): RoadmapItem => ({
  id: task.id,
  title: task.title ?? '',
  start: getCalendarDay(task.start_date),
  due: getCalendarDay(task.deadline),
  done: (task.status ?? '').toLowerCase() === 'done',
  progress: progressOf(task.subtasks),
  groupId: task.project?.id ?? task.project_id ?? NO_GROUP,
  groupLabel: task.project?.name ?? noProjectLabel,
  groupColor: task.project?.color ?? undefined,
});

/** A task of the project view; by document inside a project, else by project. */
export const projectTaskToRoadmapItem = (
  task: ProjectTaskItemData,
  groupBy: 'document' | 'project',
  labels: { noDocument: string; noProject: string },
): RoadmapItem => {
  const projectColor = task.project?.color ?? task.projectColor;
  const group =
    groupBy === 'document'
      ? {
          groupId: task.workspaceId ?? NO_GROUP,
          groupLabel:
            (task.workspaceId && task.workspaceTitle) || labels.noDocument,
        }
      : {
          groupId: task.projectId ?? NO_GROUP,
          groupLabel:
            task.project?.name ?? task.projectName ?? labels.noProject,
        };
  return {
    id: task.id,
    title: task.title,
    start: getCalendarDay(task.rawStartDate),
    due: getCalendarDay(task.rawDeadline),
    done: Boolean(task.completed),
    progress: progressOf(task.subtasks),
    ...group,
    groupColor: projectColor ?? undefined,
  };
};
