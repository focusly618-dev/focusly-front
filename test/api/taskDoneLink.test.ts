import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApolloClient,
  ApolloLink,
  InMemoryCache,
  Observable,
  gql,
} from '@apollo/client';

const taskCompleted = vi.hoisted(() => vi.fn());
vi.mock('@/services/feedbackPromptService', () => ({
  feedbackPromptService: { taskCompleted },
}));

const { taskDoneLink } = await import('@/api/taskDoneLink');

const UPDATE = gql`
  mutation UpdateTask($updateTaskInput: UpdateTaskInput!) {
    updateTask(updateTaskInput: $updateTaskInput) {
      id
      status
    }
  }
`;

const setup = (errors?: { message: string }[]) => {
  const server = new ApolloLink(({ variables: { updateTaskInput: input } }) =>
    Observable.of(
      errors
        ? { data: null, errors: errors as never }
        : { data: { updateTask: { __typename: 'Task', ...input } } },
    ),
  );
  const client = new ApolloClient({
    link: ApolloLink.from([taskDoneLink, server]),
    cache: new InMemoryCache(),
  });
  const update = (input: Record<string, string>) =>
    client.mutate({ mutation: UPDATE, variables: { updateTaskInput: input } });
  return { update };
};

describe('taskDoneLink', () => {
  beforeEach(() => taskCompleted.mockClear());

  it('notices a task becoming done, once', async () => {
    const { update } = setup();
    await update({ id: 't1', status: 'Todo' });
    expect(taskCompleted).not.toHaveBeenCalled();
    await update({ id: 't1', status: 'Done' });
    await update({ id: 't1', status: 'Done' }); // edited afterwards
    expect(taskCompleted).toHaveBeenCalledTimes(1);
    expect(taskCompleted).toHaveBeenCalledWith('t1');
  });

  it('ignores a change the server refused', async () => {
    const { update } = setup([{ message: 'no' }]);
    await update({ id: 't1', status: 'Done' }).catch(() => {});
    expect(taskCompleted).not.toHaveBeenCalled();
  });
});
