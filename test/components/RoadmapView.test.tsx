import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '@/i18n';
import { RoadmapView } from '@/components/Roadmap/RoadmapView';
import type { RoadmapItem } from '@/components/Roadmap/roadmap.types';
import { windowFor } from '@/components/Roadmap/roadmap.utils';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);
const WIN = windowFor(day(2026, 12, 5), 'month');

const items: RoadmapItem[] = [
  {
    id: 't1',
    title: 'Diseño de la API',
    start: day(2026, 12, 1),
    due: day(2026, 12, 9),
    done: false,
    progress: 0.5,
    groupId: 'p1',
    groupLabel: 'Focusly App',
    groupColor: '#3b82f6',
  },
  {
    id: 't2',
    title: 'Pagar dominio',
    start: null,
    due: day(2026, 12, 20),
    done: false,
    progress: null,
    groupId: '__none__',
    groupLabel: 'Sin proyecto',
  },
  {
    id: 't3',
    title: 'Fuera de rango',
    start: null,
    due: day(2027, 3, 1),
    done: false,
    progress: null,
    groupId: 'p1',
    groupLabel: 'Focusly App',
  },
];

const show = (over: Partial<Parameters<typeof RoadmapView>[0]> = {}) => {
  const props = {
    items,
    undatedCount: 2,
    window: WIN,
    scale: 'month' as const,
    onScaleChange: vi.fn(),
    onShift: vi.fn(),
    onToday: vi.fn(),
    onOpenTask: vi.fn(),
    onSaveDates: vi.fn(async () => {}),
    ...over,
  };
  render(<RoadmapView {...props} />);
  return props;
};

const titleButton = (name: string) =>
  screen
    .getAllByText(name)
    .map((el) => el.closest('button'))
    .find(Boolean) as HTMLElement;

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

describe('RoadmapView', () => {
  it('shows the groups and the tasks in the window, not the others', () => {
    show();
    expect(screen.getByText('Focusly App')).toBeInTheDocument();
    expect(screen.getByText('Sin proyecto')).toBeInTheDocument();
    expect(screen.getByText('Diseño de la API')).toBeInTheDocument();
    expect(screen.queryByText('Fuera de rango')).not.toBeInTheDocument();
    expect(
      screen.getByText(i18n.t('roadmap.undated', { count: 2 })),
    ).toBeInTheDocument();
  });

  it('each bar says its dates', () => {
    show();
    expect(
      screen.getByRole('button', {
        name: 'Diseño de la API: 1 dic → 9 dic',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Pagar dominio: 20 dic' }),
    ).toBeInTheDocument();
  });

  it('moves, zooms and goes back to today', () => {
    const props = show();
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('roadmap.next') }),
    );
    expect(props.onShift).toHaveBeenCalledWith(1);
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('roadmap.scale.quarter') }),
    );
    expect(props.onScaleChange).toHaveBeenCalledWith('quarter');
  });

  it('with nothing on these dates, says how to add some', () => {
    show({ items: [], undatedCount: 0 });
    expect(screen.getByText(i18n.t('roadmap.empty.title'))).toBeInTheDocument();
  });

  it('saves only the date that changed', async () => {
    const props = show();
    fireEvent.click(titleButton('Diseño de la API'));
    fireEvent.change(screen.getByLabelText(i18n.t('roadmap.dates.due')), {
      target: { value: '2026-12-12' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('roadmap.dates.save') }),
    );
    await waitFor(() =>
      expect(props.onSaveDates).toHaveBeenCalledWith('t1', {
        due: '2026-12-12',
      }),
    );
  });

  it('a start after the due day is not saved', () => {
    show();
    fireEvent.click(titleButton('Diseño de la API'));
    fireEvent.change(screen.getByLabelText(i18n.t('roadmap.dates.start')), {
      target: { value: '2026-12-20' },
    });
    expect(
      screen.getByText(i18n.t('roadmap.dates.invalid')),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: i18n.t('roadmap.dates.save') }),
    ).toBeDisabled();
  });

  it('clearing a date sends null, and the task can be opened', async () => {
    const props = show();
    fireEvent.click(titleButton('Diseño de la API'));
    fireEvent.change(screen.getByLabelText(i18n.t('roadmap.dates.start')), {
      target: { value: '' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('roadmap.dates.save') }),
    );
    await waitFor(() =>
      expect(props.onSaveDates).toHaveBeenCalledWith('t1', { start: null }),
    );

    fireEvent.click(titleButton('Pagar dominio'));
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('roadmap.dates.open') }),
    );
    expect(props.onOpenTask).toHaveBeenCalledWith('t2');
  });
});
