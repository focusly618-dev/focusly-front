import { useMemo } from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './Insights.styles';
import { useInsights } from './useInsights.hook';
import { InsightsHeader } from './components/InsightsHeader';
import { StatsCards } from './components/StatsCards';
import { ProductivityTrendsChart } from './components/ProductivityTrendsChart';
import { TimeDistributionChart } from './components/TimeDistributionChart';
import { FocusHoursMap } from './components/FocusHoursMap/FocusHoursMap';
import { GoldenHoursCard } from './components/GoldenHoursCard/GoldenHoursCard';
import { InsightsEmptyState } from './components/InsightsEmptyState/InsightsEmptyState';
import { InsightsSkeleton } from './components/InsightsSkeleton';
import {
  buildInsightsCsv,
  CATEGORIES,
  downloadCsv,
  hasNoActivity,
  isEmptyPeriod,
  localizeTrends,
  periodRange,
} from './insightsFormat';

export interface InsightsProps {
  onStartFocus?: () => void;
  onPlanDay?: () => void;
}

/** Two thirds and one third, both cards as tall as the row. */
const rowSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(0, 1fr)' },
  gap: 2,
  alignItems: 'stretch',
} as const;

export const Insights = ({ onStartFocus, onPlanDay }: InsightsProps) => {
  const { t, i18n } = useTranslation();
  const {
    stats,
    loading,
    initialLoading,
    filter,
    filters,
    setFilter,
    baseDate,
    navigatePeriod,
    resetPeriod,
    periodLabel,
  } = useInsights();

  const trends = useMemo(
    () =>
      localizeTrends(stats.productivityTrends, i18n.language, (n, from, to) =>
        t('insightsPage.trends.week', { n, from, to }),
      ),
    [stats.productivityTrends, i18n.language, t],
  );

  const empty = !loading && !initialLoading && isEmptyPeriod(stats);
  const summary = stats.summary ?? null;
  const shownWeekday = (periodRange(filter, baseDate).start.getDay() + 6) % 7;

  const handleExport = () => {
    const csv = buildInsightsCsv(stats, trends, periodLabel, {
      section: {
        summary: t('insightsPage.csv.summary'),
        trends: t('ui.insights.trendsTitle'),
        distribution: t('ui.insights.timeDistribution'),
      },
      period: t('insightsPage.csv.period'),
      focusMinutes: t('insightsPage.csv.focusMinutes'),
      previousFocusMinutes: t('insightsPage.csv.previousFocusMinutes'),
      completedTasks: t('insightsPage.csv.completedTasks'),
      totalTasks: t('insightsPage.csv.totalTasks'),
      streakDays: t('insightsPage.streak'),
      point: t('insightsPage.csv.point'),
      actualHours: t('insightsPage.csv.actualHours'),
      plannedHours: t('insightsPage.csv.plannedHours'),
      category: t('insightsPage.csv.category'),
      minutes: t('insightsPage.csv.minutes'),
      categoryName: (name) =>
        t(`insightsPage.categories.${CATEGORIES[name]?.key ?? 'other'}`),
    });
    const { start } = periodRange(filter, baseDate);
    const day = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    downloadCsv(`focusly-${filter.toLowerCase()}-${day}.csv`, csv);
  };

  return (
    <PageContainer>
      <InsightsHeader
        filter={filter}
        filters={[...filters]}
        onFilterChange={setFilter}
        baseDate={baseDate}
        onNavigate={navigatePeriod}
        onReset={resetPeriod}
        periodLabel={periodLabel}
        onExport={handleExport}
        canExport={!empty}
        disabled={initialLoading || hasNoActivity(stats)}
      />

      {initialLoading ? (
        <InsightsSkeleton />
      ) : empty ? (
        <InsightsEmptyState
          filter={filter}
          isPast={!!baseDate}
          onStartFocus={onStartFocus}
          onPlanDay={onPlanDay}
        />
      ) : (
        <Box
          sx={{
            opacity: loading ? 0.6 : 1,
            transition: 'opacity 0.25s ease-in-out',
            pointerEvents: loading ? 'none' : 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <Box id="joyride-insights-stats">
            <StatsCards
              summary={summary}
              energyScore={stats.energyScore}
              filter={filter}
            />
          </Box>

          <Box id="joyride-insights-trends" sx={rowSx}>
            <ProductivityTrendsChart data={trends} />
            <TimeDistributionChart data={stats.timeDistribution} />
          </Box>

          <Box id="joyride-insights-heatmap" sx={rowSx}>
            <FocusHoursMap
              cells={stats.focusHours ?? []}
              filter={filter}
              weekday={shownWeekday}
              goldenWindowStart={summary?.goldenWindowStart ?? null}
            />
            <GoldenHoursCard
              goldenWindowStart={summary?.goldenWindowStart ?? null}
              goldenWindowShare={summary?.goldenWindowShare ?? null}
            />
          </Box>
        </Box>
      )}
    </PageContainer>
  );
};
