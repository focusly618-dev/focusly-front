import type {
  TrendData,
  DistributionEntry,
  InsightsData,
} from './useInsights.types';

export const FILTERS = ['Daily', 'Weekly', 'Monthly'] as const;

export const DEFAULT_TRENDS: TrendData[] = [
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
].map((label) => ({
  label,
  actual: 0,
  planned: 0,
}));

export const DEFAULT_DISTRIBUTION: DistributionEntry[] = [
  { name: 'Deep Work', value: 0, color: '#008767' },
  { name: 'Meetings', value: 0, color: '#059669' },
  { name: 'Admin/Misc', value: 0, color: '#10b981' },
  { name: 'Rest/Breaks', value: 0, color: '#1e293b' },
];

export const DEFAULT_STATS: InsightsData = {
  summary: null,
  focusHours: [],
  totalFocusHours: { value: '0h 0m', change: 'No data', trend: 'neutral' },
  taskCompletion: { value: '0%', change: '0%', trend: 'neutral' },
  energyScore: { value: 'N/A', change: '0 pts', trend: 'neutral' },
  goldenWindow: { value: 'N/A', change: '-', trend: 'neutral' },
  breakHours: { value: '0h 0m', change: '0%', trend: 'neutral' },
  productivityTrends: DEFAULT_TRENDS,
  timeDistribution: DEFAULT_DISTRIBUTION,
  heatmap: [],
  heatmapLabels: [],
  heatmapCells: [],
};
