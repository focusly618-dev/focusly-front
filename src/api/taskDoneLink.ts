import { ApolloLink, gql, type ApolloCache } from '@apollo/client';
import { feedbackPromptService } from '@/services/feedbackPromptService';

const TASK_STATUS = gql`
  fragment TaskStatusBeforeUpdate on Task {
    status
  }
`;

const statusBefore = (cache: ApolloCache<unknown> | undefined, id: string) => {
  try {
    return cache?.readFragment<{ status: string }>({
      id: `Task:${id}`,
      fragment: TASK_STATUS,
    })?.status;
  } catch {
    return undefined;
  }
};

/**
 * Notices tasks being completed. Every screen (lists, board, calendar,
 * editor…) saves them with its own UpdateTask call, so it's done here once.
 */
export const taskDoneLink = new ApolloLink((operation, forward) => {
  const input = operation.variables?.updateTaskInput as
    | { id?: string; status?: string }
    | undefined;
  const id = input?.id;
  if (!id || input.status !== 'Done') return forward(operation);

  // Editing a task that was already done sends its status too.
  const wasDone = statusBefore(operation.getContext().cache, id) === 'Done';
  return forward(operation).map((result) => {
    if (!wasDone && !result.errors?.length) {
      feedbackPromptService.taskCompleted(id);
    }
    return result;
  });
});
