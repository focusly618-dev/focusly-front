import type {
  FocusHourCell,
  InsightsData,
  TrendData,
} from './useInsights.types';

/** The period filters, as the backend names them. */
export type InsightsFilter = 'Daily' | 'Weekly' | 'Monthly';

export const PERIOD_KEY: Record<string, 'daily' | 'weekly' | 'monthly'> = {
  Daily: 'daily',
  Weekly: 'weekly',
  Monthly: 'monthly',
};

/** 1122 → "18h 42m"; 45 → "45m". */
export const formatDuration = (minutes: number): string => {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
};

/** A local hour in the user's language: 9 → "9:00" (es) or "9:00 AM" (en). */
export const formatHour = (hour: number, lang: string): string =>
  new Date(2000, 0, 1, hour % 24).toLocaleTimeString(lang, {
    hour: 'numeric',
    minute: '2-digit',
  });

/** 0 = Monday … 6 = Sunday, short and in the user's language. */
export const weekdayShort = (weekday: number, lang: string): string => {
  // 3 Jan 2000 was a Monday
  const name = new Date(2000, 0, 3 + weekday).toLocaleDateString(lang, {
    weekday: 'short',
  });
  return name.replace(/\.$/, '').replace(/^./, (c) => c.toUpperCase());
};

const WEEKDAY_CODES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

/**
 * The backend labels the trend points in English ("MON", "8AM",
 * "W1 (1-7)"): they are worded here in the user's language.
 */
export const localizeTrendLabel = (
  label: string,
  lang: string,
  weekLabel: (n: number, from: number, to: number) => string,
): string => {
  const weekday = WEEKDAY_CODES.indexOf(label);
  if (weekday >= 0) return weekdayShort(weekday, lang);

  const hour = /^(\d{1,2})(AM|PM)$/.exec(label);
  if (hour) {
    const h = Number(hour[1]) % 12;
    return formatHour(hour[2] === 'PM' ? h + 12 : h, lang);
  }

  const week = /^W(\d+) \((\d+)-(\d+)\)$/.exec(label);
  if (week) return weekLabel(Number(week[1]), Number(week[2]), Number(week[3]));

  return label;
};

export const localizeTrends = (
  trends: TrendData[],
  lang: string,
  weekLabel: (n: number, from: number, to: number) => string,
): TrendData[] =>
  trends.map((point) => ({
    ...point,
    label: localizeTrendLabel(point.label, lang, weekLabel),
  }));

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** First and last day of the period shown: `baseDate` or today's. */
export const periodRange = (
  filter: string,
  baseDate: string | null,
  today: Date = new Date(),
): { start: Date; end: Date } => {
  const ref = baseDate ? new Date(`${baseDate}T00:00:00`) : startOfDay(today);
  if (filter === 'Daily') return { start: ref, end: ref };
  if (filter === 'Monthly') {
    return {
      start: new Date(ref.getFullYear(), ref.getMonth(), 1),
      end: new Date(ref.getFullYear(), ref.getMonth() + 1, 0),
    };
  }
  const monday = new Date(ref);
  monday.setDate(ref.getDate() - ((ref.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { start: monday, end: sunday };
};

/** "5 dic 2026", "30 nov – 6 dic" or "diciembre de 2026". */
export const periodLabel = (
  filter: string,
  baseDate: string | null,
  lang: string,
  today: Date = new Date(),
): string => {
  const { start, end } = periodRange(filter, baseDate, today);
  if (filter === 'Daily') {
    return start.toLocaleDateString(lang, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  if (filter === 'Monthly') {
    return start.toLocaleDateString(lang, { month: 'long', year: 'numeric' });
  }
  const short = { day: 'numeric', month: 'short' } as const;
  const sameYear = start.getFullYear() === today.getFullYear();
  const endText = end.toLocaleDateString(
    lang,
    sameYear ? short : { ...short, year: 'numeric' },
  );
  return `${start.toLocaleDateString(lang, short)} – ${endText}`;
};

/** The backend's time categories, and the key and color each is shown with. */
export const CATEGORIES: Record<string, { key: string; color: string }> = {
  'Deep Work': { key: 'deepWork', color: '#008767' },
  Meetings: { key: 'meetings', color: '#34b98f' },
  'Admin/Misc': { key: 'admin', color: '#a7dcc9' },
  'Rest/Breaks': { key: 'breaks', color: '#cbd5e1' },
};

/** Nothing to show for the period: no focus, no finished task, no trend. */
export const isEmptyPeriod = (stats: InsightsData): boolean => {
  const summary = stats.summary;
  const trendsEmpty = stats.productivityTrends.every(
    (p) => p.actual === 0 && p.planned === 0,
  );
  const distributionEmpty = stats.timeDistribution.every((d) => d.value === 0);
  if (!summary) return trendsEmpty && distributionEmpty;
  return (
    summary.focusMinutes === 0 &&
    summary.completedTasks === 0 &&
    trendsEmpty &&
    distributionEmpty
  );
};

/**
 * Nothing today, this week or this month: the period buttons stay off. Answers
 * cached before the backend sent `hasActivity` fall back to this period.
 */
export const hasNoActivity = (stats: InsightsData): boolean => {
  const flag = stats.summary?.hasActivity;
  return flag === undefined ? isEmptyPeriod(stats) : !flag;
};

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export interface CsvLabels {
  section: { summary: string; trends: string; distribution: string };
  period: string;
  focusMinutes: string;
  previousFocusMinutes: string;
  completedTasks: string;
  totalTasks: string;
  streakDays: string;
  point: string;
  actualHours: string;
  plannedHours: string;
  category: string;
  minutes: string;
  categoryName: (name: string) => string;
}

/** The period's numbers as a CSV the user can open in a spreadsheet. */
export const buildInsightsCsv = (
  stats: InsightsData,
  trends: TrendData[],
  period: string,
  labels: CsvLabels,
): string => {
  const rows: (string | number)[][] = [[labels.section.summary]];
  rows.push([labels.period, period]);
  const s = stats.summary;
  if (s) {
    rows.push([labels.focusMinutes, s.focusMinutes]);
    if (s.previousFocusMinutes != null) {
      rows.push([labels.previousFocusMinutes, s.previousFocusMinutes]);
    }
    rows.push([labels.completedTasks, s.completedTasks]);
    rows.push([labels.totalTasks, s.totalTasks]);
    rows.push([labels.streakDays, s.streakDays]);
  }
  rows.push([], [labels.section.trends]);
  rows.push([labels.point, labels.actualHours, labels.plannedHours]);
  trends.forEach((p) => rows.push([p.label, p.actual, p.planned]));
  rows.push([], [labels.section.distribution]);
  rows.push([labels.category, labels.minutes]);
  stats.timeDistribution.forEach((d) =>
    rows.push([labels.categoryName(d.name), d.value]),
  );
  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
};

export const downloadCsv = (filename: string, csv: string) => {
  // The BOM lets Excel read accents correctly
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

/** 0 for nothing, then 1–4 by the share of the busiest hour. */
export const levelOf = (minutes: number, max: number): number => {
  if (minutes <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((minutes / max) * 4)));
};

/** The hours shown: 6:00 to 22:00, widened if there was focus outside. */
export const hourSpan = (cells: FocusHourCell[]): [number, number] => {
  const hours = cells.map((c) => c.hour);
  return [Math.min(6, ...hours), Math.max(22, ...hours)];
};
