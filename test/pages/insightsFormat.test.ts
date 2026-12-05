import { describe, expect, it } from 'vitest';
import {
  buildInsightsCsv,
  formatDuration,
  hasNoActivity,
  hourSpan,
  isEmptyPeriod,
  levelOf,
  localizeTrendLabel,
  periodLabel,
  periodRange,
  type CsvLabels,
} from '@/pages/Insights/insightsFormat';
import { DEFAULT_STATS } from '@/pages/Insights/useInsights.utils';

// Saturday 5 Dec 2026
const TODAY = new Date(2026, 11, 5);
const week = (n: number, from: number, to: number) => `S${n} ${from}-${to}`;

describe('formatDuration', () => {
  it('reads as hours and minutes', () => {
    expect(formatDuration(1122)).toBe('18h 42m');
    expect(formatDuration(60)).toBe('1h 00m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(0)).toBe('0m');
  });
});

describe('periods', () => {
  it('a week runs Monday to Sunday', () => {
    const { start, end } = periodRange('Weekly', null, TODAY);
    expect(start).toEqual(new Date(2026, 10, 30));
    expect(end).toEqual(new Date(2026, 11, 6));
  });

  it('a Sunday belongs to the week that started on Monday', () => {
    const { start } = periodRange('Weekly', '2026-12-06', TODAY);
    expect(start).toEqual(new Date(2026, 10, 30));
  });

  it('a month runs to its last day', () => {
    const { start, end } = periodRange('Monthly', '2026-02-01', TODAY);
    expect(start).toEqual(new Date(2026, 1, 1));
    expect(end).toEqual(new Date(2026, 1, 28));
  });

  it('the label is in the user language', () => {
    expect(periodLabel('Weekly', null, 'es', TODAY)).toBe('30 nov – 6 dic');
    expect(periodLabel('Weekly', null, 'en', TODAY)).toBe('Nov 30 – Dec 6');
    expect(periodLabel('Monthly', null, 'es', TODAY)).toBe('diciembre de 2026');
  });

  it('a week of another year says which', () => {
    expect(periodLabel('Weekly', '2025-03-03', 'es', TODAY)).toBe(
      '3 mar – 9 mar 2025',
    );
  });
});

describe('trend labels', () => {
  it('weekdays, hours and weeks are worded for the user', () => {
    expect(localizeTrendLabel('MON', 'es', week)).toBe('Lun');
    expect(localizeTrendLabel('SUN', 'en', week)).toBe('Sun');
    expect(localizeTrendLabel('1PM', 'es', week)).toBe('13:00');
    expect(localizeTrendLabel('12AM', 'en', week)).toBe('12:00 AM');
    expect(localizeTrendLabel('W2 (8-14)', 'es', week)).toBe('S2 8-14');
  });

  it('an unknown label stays as it is', () => {
    expect(localizeTrendLabel('Q1', 'es', week)).toBe('Q1');
  });
});

describe('focus map', () => {
  it('levels go by the share of the busiest hour', () => {
    expect(levelOf(0, 60)).toBe(0);
    expect(levelOf(1, 60)).toBe(1);
    expect(levelOf(30, 60)).toBe(2);
    expect(levelOf(60, 60)).toBe(4);
  });

  it('the hours widen when there was focus outside 6–22', () => {
    expect(hourSpan([])).toEqual([6, 22]);
    expect(
      hourSpan([
        { weekday: 0, hour: 4, minutes: 10 },
        { weekday: 1, hour: 23, minutes: 10 },
      ]),
    ).toEqual([4, 23]);
  });
});

describe('isEmptyPeriod', () => {
  it('the defaults are empty', () => {
    expect(isEmptyPeriod(DEFAULT_STATS)).toBe(true);
  });

  it('focus time is enough not to be', () => {
    expect(
      isEmptyPeriod({
        ...DEFAULT_STATS,
        summary: {
          focusMinutes: 25,
          previousFocusMinutes: null,
          completedTasks: 0,
          totalTasks: 0,
          streakDays: 1,
          bestStreakDays: 1,
          goldenWindowStart: 9,
          goldenWindowShare: 100,
          periodStart: '2026-11-30',
          periodEnd: '2026-12-05',
        },
      }),
    ).toBe(false);
  });
});

describe('CSV export', () => {
  const labels: CsvLabels = {
    section: {
      summary: 'Resumen',
      trends: 'Rendimiento',
      distribution: 'Tiempo',
    },
    period: 'Periodo',
    focusMinutes: 'Minutos de enfoque',
    previousFocusMinutes: 'Antes',
    completedTasks: 'Hechas',
    totalTasks: 'Total',
    streakDays: 'Racha',
    point: 'Punto',
    actualHours: 'Reales',
    plannedHours: 'Objetivo',
    category: 'Categoría',
    minutes: 'Minutos',
    categoryName: (name) => (name === 'Deep Work' ? 'Trabajo profundo' : name),
  };

  it('has the period, its trend and where the time went', () => {
    const csv = buildInsightsCsv(
      {
        ...DEFAULT_STATS,
        timeDistribution: [{ name: 'Deep Work', value: 90, color: '#000' }],
      },
      [{ label: 'Lun', actual: 1.5, planned: 2 }],
      '30 nov – 6 dic',
      labels,
    );
    const lines = csv.split('\n');
    expect(lines).toContain('Periodo,30 nov – 6 dic');
    expect(lines).toContain('Lun,1.5,2');
    expect(lines).toContain('Trabajo profundo,90');
  });

  it('quotes values with commas', () => {
    const csv = buildInsightsCsv(DEFAULT_STATS, [], 'Dec 1, 2026', labels);
    expect(csv).toContain('Periodo,"Dec 1, 2026"');
  });
});

describe('hasNoActivity', () => {
  const summary = {
    focusMinutes: 0,
    previousFocusMinutes: null,
    completedTasks: 0,
    totalTasks: 3,
    streakDays: 0,
    bestStreakDays: 0,
    goldenWindowStart: null,
    goldenWindowShare: null,
    periodStart: '2026-11-30',
    periodEnd: '2026-12-06',
  };

  it('nothing ever done keeps the periods off', () => {
    expect(
      hasNoActivity({
        ...DEFAULT_STATS,
        summary: { ...summary, hasActivity: false },
      }),
    ).toBe(true);
  });

  it('an empty week with activity before keeps them on', () => {
    expect(
      hasNoActivity({
        ...DEFAULT_STATS,
        summary: { ...summary, hasActivity: true },
      }),
    ).toBe(false);
  });

  it('an answer without the flag goes by the period shown', () => {
    expect(hasNoActivity(DEFAULT_STATS)).toBe(true);
  });
});
