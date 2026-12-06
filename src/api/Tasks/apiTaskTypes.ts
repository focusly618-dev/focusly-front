import type { Subtask } from '@/redux/tasks/task.types';

export interface TaskFilterInput {
  status?: (
    | 'Todo'
    | 'Planning'
    | 'Pending'
    | 'On Hold'
    | 'Review'
    | 'Done'
    | 'Backlog'
    | 'Scheduled'
    | 'Archived'
  )[];
  priorityLevel?: number[];
  category?: string[];
  startDate?: string;
  endDate?: string;
  searchTerm?: string;
  tags?: string[];
  project_id?: string;
  projectId?: string;
  workspace_id?: string;
  has_project?: boolean;
  hasProject?: boolean;
}

export interface TaskSortInput {
  sort?: string;
  order?: string;
}

export interface TaskResponse {
  id: string;
  user_id: string;
  is_owner?: boolean;
  title: string;
  description?: string;
  notes: string;
  estimate_timer: number;
  estimate_minutes: number;
  real_timer?: number;
  duration?: string;
  priority_level: number;
  category: string;
  color?: string;
  /** null when the task has no date. */
  deadline: string | null;
  status:
    | 'Todo'
    | 'Planning'
    | 'Pending'
    | 'On Hold'
    | 'Review'
    | 'Done'
    | 'Backlog'
    | 'Scheduled'
    | 'Archived';
  completed_at?: string;
  created_at?: string;
  updated_at: string;
  deleted_at?: string;
  tags: { name: string }[];
  filters?: TaskFilterInput;
  sort?: TaskSortInput;
  links?: { title: string; url: string }[];
  time_logs?: { date: string; minutes: number }[];
  subtasks?: Subtask[];
  google_event_id?: string;
  collaborators?: {
    name: string;
    email: string;
    avatar?: string;
    responseStatus?: string;
  }[];
  estimated_start_date?: string;
  /** The roadmap's start day (not a calendar time). */
  start_date?: string | null;
  estimated_end_date?: string;
  task_type?: string;
  source?: string;
  workspace_id?: string | null;
  project_id?: string | null;
  project?: {
    id: string;
    name: string;
    color?: string | null;
    emoji?: string | null;
  } | null;
  workspace?: {
    id: string;
    title: string;
    content?: string;
    updatedAt?: string;
    folder?: {
      id: string;
      name: string;
      color?: string;
    } | null;
    project?: {
      id: string;
      name: string;
      color?: string;
    } | null;
  };
  use_ai?: boolean;
  ai_suggestion?: boolean | string;
}

export interface updateTask {
  id: string;
  title?: string;
  notes?: string;
  estimate_timer?: number;
  priority_level?: number;
  deadline?: string;
  status?:
    | 'Todo'
    | 'Planning'
    | 'Pending'
    | 'On Hold'
    | 'Review'
    | 'Done'
    | 'Backlog'
    | 'Scheduled'
    | 'Archived';
  estimated_start_date?: string;
  /** The roadmap's start day (not a calendar time). */
  start_date?: string | null;
  estimated_end_date?: string;
  subtasks?: Subtask[];
  use_ai?: boolean;
  project_id?: string | null;
  workspace_id?: string | null;
}

export interface CreateTaskRequest {
  user_id: string;
  title: string;
  notes: string;
  estimate_timer: number;
  priority_level: number;
  deadline: string;
  status:
    | 'Todo'
    | 'Planning'
    | 'Pending'
    | 'On Hold'
    | 'Review'
    | 'Done'
    | 'Backlog'
    | 'Scheduled'
    | 'Archived';
  tags: string[];
  subtasks?: Subtask[];
  estimated_start_date?: string;
  /** The roadmap's start day (not a calendar time). */
  start_date?: string | null;
  estimated_end_date?: string;
  use_ai?: boolean;
  project_id?: string | null;
  workspace_id?: string | null;
}
