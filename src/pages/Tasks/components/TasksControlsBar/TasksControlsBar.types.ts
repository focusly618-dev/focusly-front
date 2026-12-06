import type { TasksViewMode } from '@/pages/Tasks/Tasks.types';
import type { FilterState } from '../FilterPopover/FilterPopover';
import type { SortState } from '../SortPopover/SortPopover';
import type { DateRangeFilter } from '../../hooks/useTasksFilters.hook';
import type { TaskResponse } from '@/api/Tasks/apiTaskTypes';

export interface TasksControlsBarProps {
  viewMode: TasksViewMode;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filterAnchorEl: HTMLElement | null;
  sortAnchorEl: HTMLElement | null;
  onAddTaskClick: () => void;

  activeSort: SortState | null;
  activeFilterState: FilterState;
  tags: string[];
  tagSearchTerm: string;
  setTagSearchTerm: (term: string) => void;
  handleFilterClick: (
    event: React.MouseEvent<HTMLElement>,
    type: string,
  ) => void;
  handleFilterClose: () => void;
  handleApplyFilters: (filters: FilterState) => void;
  handleSortClose: () => void;
  handleApplySort: (sort: SortState) => void;

  // Added for layout restructure matching screenshot
  filteredTasks: TaskResponse[];
  dateRange: DateRangeFilter;
  setDateRange: (range: DateRangeFilter) => void;
  referenceDate: Date;
  periodLabel: string;
  onGoToPreviousPeriod: () => void;
  onGoToNextPeriod: () => void;
  setViewMode: (mode: TasksViewMode) => void;
  setPriorityFilter?: (priority: number | undefined) => void;
}
