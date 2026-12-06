export type RoadmapScale = 'month' | 'quarter';

/** A task as the roadmap draws it. */
export interface RoadmapItem {
  id: string;
  title: string;
  /** The day its work begins; null: only its due day. */
  start: Date | null;
  /** The day it's due; null: only its start day. */
  due: Date | null;
  done: boolean;
  /** Share of subtasks done (0–1); null without subtasks. */
  progress: number | null;
  /** The row group it goes in (a project, a document…). */
  groupId: string;
  groupLabel: string;
  groupColor?: string;
}

/** The days on screen, first and last included. */
export interface RoadmapWindow {
  start: Date;
  end: Date;
  days: number;
}

/** What the dates popover saves: "YYYY-MM-DD", or null to clear it. */
export interface RoadmapDates {
  start: string | null;
  due: string | null;
}
