import { describe, expect, it } from 'vitest';
import {
  buildCreateTaskPayload,
  toCollaboratorInputs,
  toTimeLogInputs,
} from '@/pages/Tasks/components/TaskDetailModal/TaskDetailModal.utils';

// What Apollo hands back for a task: every object carries its __typename,
// which TimeLogInput and CollaboratorInput refuse
const fromApollo = {
  time_logs: [{ __typename: 'TimeLog', date: '2026-12-05', minutes: 240 }],
  collaborators: [
    {
      __typename: 'Collaborator',
      name: 'Ana',
      email: 'ana@example.com',
      avatar: null,
      responseStatus: 'accepted',
    },
  ],
};

describe('task inputs never carry __typename', () => {
  it('time logs keep only their date and minutes', () => {
    expect(toTimeLogInputs(fromApollo.time_logs)).toEqual([
      { date: '2026-12-05', minutes: 240 },
    ]);
  });

  it('collaborators keep their fields', () => {
    const [collaborator] = toCollaboratorInputs(fromApollo.collaborators);
    expect(collaborator).not.toHaveProperty('__typename');
    expect(collaborator).toEqual({
      name: 'Ana',
      email: 'ana@example.com',
      avatar: null,
      responseStatus: 'accepted',
    });
  });

  it('nothing read is touched', () => {
    toCollaboratorInputs(fromApollo.collaborators);
    expect(fromApollo.collaborators[0].__typename).toBe('Collaborator');
  });

  it('no list is an empty list', () => {
    expect(toTimeLogInputs(undefined)).toEqual([]);
    expect(toCollaboratorInputs(null)).toEqual([]);
  });

  it('a task built to be saved has none', () => {
    const payload = buildCreateTaskPayload({
      state: {
        title: 'Escribir',
        time_logs: fromApollo.time_logs,
        collaborators: fromApollo.collaborators,
      },
    } as unknown as Parameters<typeof buildCreateTaskPayload>[0]);
    expect(JSON.stringify(payload)).not.toContain('__typename');
  });
});
