import type { InsightsSummary, StatValue } from '../../useInsights.types';

export interface StatsCardsProps {
  summary: InsightsSummary | null | undefined;
  energyScore: StatValue;
  filter: string;
}
