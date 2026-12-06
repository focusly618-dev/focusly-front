import { describe, expect, it, vi } from 'vitest';
import {
  groupItems,
  isOverdue,
  monthSegments,
  NO_GROUP,
  placeOn,
  spanOf,
  windowFor,
  windowLabel,
} from '@/components/Roadmap/roadmap.utils';
import {
  projectTaskToRoadmapItem,
  taskToRoadmapItem,
} from '@/components/Roadmap/roadmap.adapters';
import type { RoadmapItem } from '@/components/Roadmap/roadmap.types';
import type { ProjectTaskItemData } from '@/pages/Projects/components/ProjectTasks/projectTasks.types';
import { executeSingleAction } from '@/components/chat/actionPlan/actionExecution';
import type { ParsedLuminaAction } from '@/utils';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);
// Saturday 5 Dec 2026
const TODAY = day(2026, 12, 5);

const item = (over: Partial<RoadmapItem> = {}): RoadmapItem => ({
  id: 't1',
  title: 'Beta',
  start: null,
  due: null,
  done: false,
  progress: null,
  groupId: 'p1',
  groupLabel: 'Focusly',
  ...over,
});

describe('the roadmap window', () => {
  it('starts on the Monday a week before and lasts the scale', () => {
    const month = windowFor(TODAY, 'month');
    expect(month.start).toEqual(day(2026, 11, 23));
    expect(month.days).toBe(42);
    expect(month.end).toEqual(day(2027, 1, 3));
    expect(windowFor(TODAY, 'quarter').days).toBe(91);
  });

  it('says which months it crosses', () => {
    const win = windowFor(TODAY, 'month');
    expect(monthSegments(win, 'es').map((m) => [m.offset, m.length])).toEqual([
      [0, 8],
      [8, 31],
      [39, 3],
    ]);
    expect(windowLabel(win, 'es')).toBe('23 nov 2026 – 3 ene 2027');
  });
});

describe('placing a task', () => {
  const win = windowFor(TODAY, 'month');

  it('a span is its days from the window start', () => {
    expect(
      placeOn(item({ start: day(2026, 12, 1), due: day(2026, 12, 3) }), win),
    ).toEqual({ offset: 8, length: 3, cutStart: false, cutEnd: false });
  });

  it('one date alone is a single day', () => {
    expect(placeOn(item({ due: day(2026, 12, 10) }), win)?.length).toBe(1);
    expect(placeOn(item({ start: day(2026, 12, 10) }), win)?.length).toBe(1);
  });

  it('is cut at the window edges, and left out when outside', () => {
    expect(
      placeOn(item({ start: day(2026, 11, 1), due: day(2026, 11, 25) }), win),
    ).toEqual({ offset: 0, length: 3, cutStart: true, cutEnd: false });
    expect(placeOn(item({ due: day(2026, 10, 1) }), win)).toBeNull();
    expect(placeOn(item(), win)).toBeNull();
  });

  it('dates given backwards still make a span', () => {
    expect(
      spanOf(item({ start: day(2026, 12, 9), due: day(2026, 12, 2) })),
    ).toEqual({ first: day(2026, 12, 2), last: day(2026, 12, 9) });
  });

  it('is late when its last day passed and it is not done', () => {
    expect(isOverdue(item({ due: day(2026, 12, 4) }), TODAY)).toBe(true);
    expect(isOverdue(item({ due: day(2026, 12, 5) }), TODAY)).toBe(false);
    expect(isOverdue(item({ due: day(2026, 12, 4), done: true }), TODAY)).toBe(
      false,
    );
  });
});

describe('grouping', () => {
  it('groups go in the order their first task starts, "none" last', () => {
    const groups = groupItems([
      item({ id: 'a', groupId: 'p2', groupLabel: 'B', due: day(2026, 12, 9) }),
      item({
        id: 'b',
        groupId: NO_GROUP,
        groupLabel: '-',
        due: day(2026, 12, 1),
      }),
      item({ id: 'c', groupId: 'p1', groupLabel: 'A', due: day(2026, 12, 2) }),
      item({ id: 'd', groupId: 'p2', groupLabel: 'B', due: day(2026, 12, 3) }),
    ]);
    expect(groups.map((g) => g.id)).toEqual(['p1', 'p2', NO_GROUP]);
    expect(groups[1].items.map((i) => i.id)).toEqual(['d', 'a']);
  });
});

describe('adapters', () => {
  it('a task from the roadmap query goes in its project', () => {
    const roadmapItem = taskToRoadmapItem(
      {
        id: 't1',
        title: 'Beta',
        status: 'Done',
        start_date: '2026-12-08T06:00:00+00:00',
        deadline: '2026-12-15T06:00:00+00:00',
        subtasks: [{ completed: true }, { completed: false }],
        project: { id: 'p1', name: 'Focusly', color: '#3b82f6' },
      },
      'Sin proyecto',
    );
    expect(roadmapItem).toMatchObject({
      done: true,
      progress: 0.5,
      groupId: 'p1',
      groupLabel: 'Focusly',
      groupColor: '#3b82f6',
    });
    expect(roadmapItem.due?.getDate()).toBeGreaterThanOrEqual(14);
  });

  it('a loose task goes in "no project"', () => {
    expect(taskToRoadmapItem({ id: 't2' }, 'Sin proyecto')).toMatchObject({
      groupId: NO_GROUP,
      groupLabel: 'Sin proyecto',
      start: null,
      due: null,
      progress: null,
    });
  });

  it('inside a project, a task goes in its document', () => {
    const task = {
      id: 't1',
      title: 'Beta',
      status: 'todo',
      workspaceId: 'w1',
      workspaceTitle: 'Brief',
      projectId: 'p1',
      project: { id: 'p1', name: 'Focusly', color: '#22c55e' },
      rawStartDate: '2026-12-01T06:00:00+00:00',
    } as ProjectTaskItemData;
    const labels = { noDocument: 'Sin documento', noProject: 'Sin proyecto' };
    expect(projectTaskToRoadmapItem(task, 'document', labels)).toMatchObject({
      groupId: 'w1',
      groupLabel: 'Brief',
      groupColor: '#22c55e',
    });
    expect(
      projectTaskToRoadmapItem(
        { ...task, workspaceId: undefined },
        'document',
        labels,
      ).groupLabel,
    ).toBe('Sin documento');
    expect(projectTaskToRoadmapItem(task, 'project', labels).groupLabel).toBe(
      'Focusly',
    );
  });
});

describe('Lumina moves a task on the roadmap', () => {
  const run = async (type: string, payload: Record<string, unknown>) => {
    const createTask = vi
      .fn()
      .mockResolvedValue({ data: { createTask: { id: 't1' } } });
    const updateTask = vi
      .fn()
      .mockResolvedValue({ data: { updateTask: { id: 't1' } } });
    await executeSingleAction(
      { type, payload } as ParsedLuminaAction,
      { createTask, updateTask, userId: 'u1' } as unknown as Parameters<
        typeof executeSingleAction
      >[1],
    );
    return type === 'CREATE_TASK'
      ? createTask.mock.calls[0][0].variables.createTaskInput
      : updateTask.mock.calls[0][0].variables.updateTaskInput;
  };
  const localMidnight = (y: number, m: number, d: number) =>
    new Date(y, m - 1, d).toISOString();

  it('a new task gets its start day', async () => {
    const input = await run('CREATE_TASK', {
      title: 'Beta',
      deadline: '2026-12-15T17:00:00',
      start_date: '2026-12-08',
    });
    expect(input.start_date).toBe(localMidnight(2026, 12, 8));
  });

  it('an update sets, clears or leaves the start day', async () => {
    expect(
      (await run('UPDATE_TASK', { id: 't1', start_date: '2026-12-08' }))
        .start_date,
    ).toBe(localMidnight(2026, 12, 8));
    expect(
      (await run('UPDATE_TASK', { id: 't1', start_date: null })).start_date,
    ).toBeNull();
    expect(
      'start_date' in (await run('UPDATE_TASK', { id: 't1', status: 'Done' })),
    ).toBe(false);
  });
});
