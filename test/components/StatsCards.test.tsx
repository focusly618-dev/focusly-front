import { beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material';
import i18n from '@/i18n';
import { getDesignTokens } from '@/context/theme/theme';
import { StatsCards } from '@/pages/Insights/components/StatsCards/StatsCards';
import type { StatsCardsProps } from '@/pages/Insights/components/StatsCards/StatsCards.types';
import type { InsightsSummary } from '@/pages/Insights/useInsights.types';

const energy = (value: string) =>
  ({ value, change: '', trend: 'neutral' }) as StatsCardsProps['energyScore'];

const summary = (over: Partial<InsightsSummary> = {}): InsightsSummary => ({
  focusMinutes: 0,
  previousFocusMinutes: null,
  completedTasks: 0,
  totalTasks: 0,
  streakDays: 0,
  bestStreakDays: 0,
  goldenWindowStart: null,
  goldenWindowShare: null,
  periodStart: '2026-11-30',
  periodEnd: '2026-12-05',
  ...over,
});

const show = (over: Partial<StatsCardsProps> = {}) =>
  render(
    <ThemeProvider theme={createTheme(getDesignTokens('light'))}>
      <StatsCards
        summary={summary()}
        energyScore={energy('N/A')}
        filter="Weekly"
        {...over}
      />
    </ThemeProvider>,
  );

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

describe('StatsCards', () => {
  it('without data shows no invented numbers', () => {
    const { container } = show();
    const text = container.textContent ?? '';
    for (const invented of ['24h 15m', '85%', '78/100', '+12%', '▲', '▼']) {
      expect(text).not.toContain(invented);
    }
    expect(screen.getByText('0m')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getAllByText('Sin datos todavía')).toHaveLength(3);
  });

  it('compares the focus time with the week before', () => {
    show({
      summary: summary({ focusMinutes: 1122, previousFocusMinutes: 987 }),
    });
    expect(screen.getByText('18h 42m')).toBeInTheDocument();
    expect(
      screen.getByText('▲ 2h 15m vs la semana anterior'),
    ).toBeInTheDocument();
  });

  it('says when there is nothing before to compare with', () => {
    show({ summary: summary({ focusMinutes: 60 }), filter: 'Monthly' });
    expect(
      screen.getByText('Sin datos del mes anterior para comparar'),
    ).toBeInTheDocument();
  });

  it('a drop is shown as a drop', () => {
    show({
      summary: summary({ focusMinutes: 30, previousFocusMinutes: 90 }),
      filter: 'Daily',
    });
    expect(screen.getByText('▼ 1h 00m vs ayer')).toBeInTheDocument();
  });

  it('tasks say how many of how many, and what is left', () => {
    show({ summary: summary({ completedTasks: 19, totalTasks: 25 }) });
    expect(screen.getByText('76%')).toBeInTheDocument();
    expect(screen.getByText('19 de 25')).toBeInTheDocument();
    expect(screen.getByText('6 pendientes')).toBeInTheDocument();
  });

  it('energy keeps its scale', () => {
    show({ energyScore: energy('82/100') });
    expect(screen.getByText('82')).toBeInTheDocument();
    expect(screen.getByText('/ 100')).toBeInTheDocument();
  });

  it('the streak shows the current and the best run', () => {
    show({ summary: summary({ streakDays: 5, bestStreakDays: 9 }) });
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('días seguidos')).toBeInTheDocument();
    expect(screen.getByText('9 días')).toBeInTheDocument();
  });
});
