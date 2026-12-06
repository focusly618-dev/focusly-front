import { useMemo } from 'react';
import { RoadmapView } from '@/components/Roadmap/RoadmapView';
import { useRoadmapDates } from '@/components/Roadmap/useRoadmapDates.hook';
import { useRoadmapTasks } from '@/components/Roadmap/useRoadmapTasks.hook';
import { useRoadmapWindow } from '@/components/Roadmap/useRoadmapWindow.hook';

interface TasksRoadmapProps {
  /** The page's search box narrows the roadmap by title too. */
  searchTerm?: string;
  onOpenTask: (id: string) => void;
}

/** Every task with a date, projects' included, a row group per project. */
export const TasksRoadmap = ({
  searchTerm = '',
  onOpenTask,
}: TasksRoadmapProps) => {
  const roadmapWindow = useRoadmapWindow();
  const { items, undatedCount, loading } = useRoadmapTasks(
    roadmapWindow.window,
  );
  const saveDates = useRoadmapDates();

  const term = searchTerm.trim().toLowerCase();
  const shown = useMemo(
    () =>
      term
        ? items.filter((item) => item.title.toLowerCase().includes(term))
        : items,
    [items, term],
  );

  return (
    <RoadmapView
      items={shown}
      undatedCount={undatedCount}
      window={roadmapWindow.window}
      scale={roadmapWindow.scale}
      onScaleChange={roadmapWindow.setScale}
      onShift={roadmapWindow.shift}
      onToday={roadmapWindow.goToToday}
      loading={loading}
      onOpenTask={onOpenTask}
      onSaveDates={saveDates}
    />
  );
};
