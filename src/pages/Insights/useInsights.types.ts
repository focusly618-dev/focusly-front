export interface HeatmapCompletedTask {
  id: string;
  title: string;
  completedAt?: string | null;
  category?: string | null;
  realTimer?: number | null;
}

export interface HeatmapCellData {
  key: string;
  label: string;
  intensity: number;
  count: number;
  tasks: HeatmapCompletedTask[];
}

export interface StatValue {
  value: string;
  change: string;
  trend: string;
}

export interface TrendData {
  label: string;
  actual: number;
  planned: number;
}

export interface DistributionEntry {
  name: string;
  value: number;
  color: string;
}

/** Plain numbers from the backend: the page words them in the user's language. */
export interface InsightsSummary {
  focusMinutes: number;
  /** null: the period before had no focus time to compare with */
  previousFocusMinutes: number | null;
  completedTasks: number;
  totalTasks: number;
  streakDays: number;
  bestStreakDays: number;
  /** Local hour the best two hours start at; null without focus time */
  goldenWindowStart: number | null;
  goldenWindowShare: number | null;
  periodStart: string;
  periodEnd: string;
  /** Focus or a finished task today, this week or this month: what the
   * period buttons can show */
  hasActivity?: boolean;
}

/** Focus minutes on a weekday (0 = Monday) at a local hour. */
export interface FocusHourCell {
  weekday: number;
  hour: number;
  minutes: number;
}

export interface InsightsData {
  summary?: InsightsSummary | null;
  focusHours?: FocusHourCell[];
  totalFocusHours: StatValue;
  taskCompletion: StatValue;
  energyScore: StatValue;
  goldenWindow: StatValue;
  breakHours: StatValue;
  productivityTrends: TrendData[];
  timeDistribution: DistributionEntry[];
  heatmap: number[];
  heatmapLabels: string[];
  heatmapCells: HeatmapCellData[];
}
