import type { RoadmapItem, RoadmapScale, RoadmapWindow } from './roadmap.types';

/** How many days each scale shows, how wide a day is and how far an arrow moves. */
export const SCALES: Record<
  RoadmapScale,
  { days: number; dayWidth: number; step: number }
> = {
  month: { days: 42, dayWidth: 34, step: 28 },
  quarter: { days: 91, dayWidth: 12, step: 91 },
};

export const NO_GROUP = '__none__';

const DAY_MS = 86_400_000;

export const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Whole days from a to b; rounding keeps daylight-saving days whole. */
export const daysBetween = (a: Date, b: Date) =>
  Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);

const mondayOf = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));

/** A week before the anchor's week, then the scale's length. */
export const windowFor = (anchor: Date, scale: RoadmapScale): RoadmapWindow => {
  const start = addDays(mondayOf(anchor), -7);
  const days = SCALES[scale].days;
  return { start, end: addDays(start, days - 1), days };
};

/** "2026-12-08" for a local day. */
export const toDayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;

/** First and last day of the item; one date alone is a single day. */
export const spanOf = (
  item: Pick<RoadmapItem, 'start' | 'due'>,
): { first: Date; last: Date } | null => {
  const first = item.start ?? item.due;
  const last = item.due ?? item.start;
  if (!first || !last) return null;
  return first <= last ? { first, last } : { first: last, last: first };
};

/** Where the item sits in the window, in days; null when it's outside. */
export const placeOn = (
  item: Pick<RoadmapItem, 'start' | 'due'>,
  win: RoadmapWindow,
): {
  offset: number;
  length: number;
  cutStart: boolean;
  cutEnd: boolean;
} | null => {
  const span = spanOf(item);
  if (!span) return null;
  const from = daysBetween(win.start, span.first);
  const to = daysBetween(win.start, span.last);
  if (to < 0 || from > win.days - 1) return null;
  const offset = Math.max(0, from);
  const last = Math.min(win.days - 1, to);
  return {
    offset,
    length: last - offset + 1,
    cutStart: from < 0,
    cutEnd: to > win.days - 1,
  };
};

export const isOverdue = (item: RoadmapItem, today: Date) => {
  const span = spanOf(item);
  return !item.done && !!span && span.last < startOfDay(today);
};

export interface RoadmapGroup {
  id: string;
  label: string;
  color?: string;
  items: RoadmapItem[];
}

/** Groups in the order their first task starts; the "none" group last. */
export const groupItems = (items: RoadmapItem[]): RoadmapGroup[] => {
  const sorted = [...items].sort(
    (a, b) =>
      (spanOf(a)?.first.getTime() ?? 0) - (spanOf(b)?.first.getTime() ?? 0),
  );
  const groups = new Map<string, RoadmapGroup>();
  for (const item of sorted) {
    let group = groups.get(item.groupId);
    if (!group) {
      group = {
        id: item.groupId,
        label: item.groupLabel,
        color: item.groupColor,
        items: [],
      };
      groups.set(item.groupId, group);
    }
    group.items.push(item);
  }
  const list = [...groups.values()];
  return [
    ...list.filter((g) => g.id !== NO_GROUP),
    ...list.filter((g) => g.id === NO_GROUP),
  ];
};

/** The months the window crosses, with the days of each on screen. */
export const monthSegments = (win: RoadmapWindow, lang: string) => {
  const segments: {
    key: string;
    label: string;
    offset: number;
    length: number;
  }[] = [];
  for (let i = 0; i < win.days; i++) {
    const day = addDays(win.start, i);
    const key = `${day.getFullYear()}-${day.getMonth()}`;
    const last = segments[segments.length - 1];
    if (last?.key === key) {
      last.length += 1;
    } else {
      segments.push({
        key,
        label: day.toLocaleDateString(lang, { month: 'long', year: 'numeric' }),
        offset: i,
        length: 1,
      });
    }
  }
  return segments;
};

/** "1 – 14 dic 2026" or "30 nov 2026 – 11 ene 2027". */
export const windowLabel = (win: RoadmapWindow, lang: string) => {
  const sameYear = win.start.getFullYear() === win.end.getFullYear();
  const first = win.start.toLocaleDateString(lang, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const last = win.end.toLocaleDateString(lang, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${first} – ${last}`;
};
