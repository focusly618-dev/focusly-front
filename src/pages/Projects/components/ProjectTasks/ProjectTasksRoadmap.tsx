import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RoadmapView } from '@/components/Roadmap/RoadmapView';
import { projectTaskToRoadmapItem } from '@/components/Roadmap/roadmap.adapters';
import { useRoadmapDates } from '@/components/Roadmap/useRoadmapDates.hook';
import { useRoadmapWindow } from '@/components/Roadmap/useRoadmapWindow.hook';
import type { ProjectTaskItemData } from './projectTasks.types';

interface ProjectTasksRoadmapProps {
  /** The tasks the view shows (its filters applied). */
  tasks: ProjectTaskItemData[];
  /** Inside a project: a row group per document; else per project. */
  groupBy: 'document' | 'project';
  onOpenTask: (task: ProjectTaskItemData) => void;
}

/** The project view's tasks on a timeline. */
export const ProjectTasksRoadmap = ({
  tasks,
  groupBy,
  onOpenTask,
}: ProjectTasksRoadmapProps) => {
  const { t } = useTranslation();
  const roadmapWindow = useRoadmapWindow();
  // The project's list is in the cache: nothing to refetch
  const saveDates = useRoadmapDates([]);

  const items = useMemo(() => {
    const labels = {
      noDocument: t('roadmap.noDocument'),
      noProject: t('roadmap.noProject'),
    };
    return tasks.map((task) => projectTaskToRoadmapItem(task, groupBy, labels));
  }, [tasks, groupBy, t]);

  const undatedCount = items.filter(
    (item) => !item.start && !item.due && !item.done,
  ).length;

  return (
    <RoadmapView
      items={items}
      undatedCount={undatedCount}
      window={roadmapWindow.window}
      scale={roadmapWindow.scale}
      onScaleChange={roadmapWindow.setScale}
      onShift={roadmapWindow.shift}
      onToday={roadmapWindow.goToToday}
      onOpenTask={(id) => {
        const task = tasks.find((x) => x.id === id);
        if (task) onOpenTask(task);
      }}
      onSaveDates={saveDates}
    />
  );
};
