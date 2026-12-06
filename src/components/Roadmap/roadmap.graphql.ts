import { gql } from '@apollo/client';

// The subtasks go whole: a partial list would overwrite the cached task's
// for every other query that reads it.
export const ROADMAP_TASKS = gql`
  query RoadmapTasks($start: String!, $end: String!, $projectId: String) {
    roadmap: roadmapTasks(start: $start, end: $end, projectId: $projectId) {
      tasks {
        id
        title
        status
        start_date
        deadline
        project_id
        subtasks {
          id
          title
          completed
          completed_at
          estimate_timer
        }
        project {
          id
          name
          color
        }
      }
      undatedCount
    }
  }
`;

export const UPDATE_TASK_DATES = gql`
  mutation UpdateTaskDates($input: UpdateTaskInput!) {
    updateTask(updateTaskInput: $input) {
      id
      start_date
      deadline
    }
  }
`;
