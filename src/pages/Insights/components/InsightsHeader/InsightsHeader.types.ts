export interface InsightsHeaderProps {
  filter: string;
  filters: string[];
  onFilterChange: (filter: string) => void;
  /** null while the current period is shown */
  baseDate: string | null;
  onNavigate: (direction: 'prev' | 'next') => void;
  onReset: () => void;
  periodLabel: string;
  onExport: () => void;
  canExport: boolean;
  /** While the first numbers load there is nothing to switch between */
  disabled?: boolean;
}
