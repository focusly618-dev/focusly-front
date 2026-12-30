// When Focusly asks for an opinion, and how often. It only asks at a natural
// pause (a focus session finished, the day's third task done, Lumina having
// helped), at most twice a week, and never on top of something else.

import type { FeedbackSource } from '@/api/Feedback/feedbackApi';
import { safeSetItem } from '@/utils/storage/localData';

const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;
export const MAX_PROMPTS_PER_WEEK = 2;
/** Between one prompt and the next. */
export const MIN_GAP_MS = 2 * DAY_MS;
/** Tasks completed in a day before asking about them. */
export const TASKS_BEFORE_PROMPT = 3;

/** The pause between what the user finished and the question. */
export const PROMPT_DELAY_MS = 2000;
/** If something is open then (a dialog, a menu), it waits up to this long. */
export const MAX_WAIT_MS = 30_000;

/** The sources that ask by themselves; "manual" is opened by the user. */
export type PromptSource = Exclude<FeedbackSource, 'manual'>;

export interface FeedbackPrompt {
  source: PromptSource;
  /** The user started answering: it no longer goes away by itself. */
  touched: boolean;
}

interface Snapshot {
  prompt: FeedbackPrompt | null;
  manualOpen: boolean;
}

interface History {
  shown: { source: PromptSource; at: number }[];
  /** Tasks completed today (local day), each counted once. */
  tasks: { day: string; ids: string[] };
}

type Listener = () => void;

const storageKey = (userId: string) => `focusly_feedback_prompts_${userId}`;

const localDay = (now: number) => new Date(now).toDateString();

const readHistory = (userId: string): History => {
  const empty: History = { shown: [], tasks: { day: '', ids: [] } };
  try {
    const saved = JSON.parse(
      localStorage.getItem(storageKey(userId)) ?? 'null',
    ) as Partial<History> | null;
    return {
      shown: Array.isArray(saved?.shown) ? saved.shown : empty.shown,
      tasks: Array.isArray(saved?.tasks?.ids) ? saved.tasks : empty.tasks,
    };
  } catch {
    return empty;
  }
};

/** Whether this source may ask now, given what was asked before. */
export const mayPrompt = (
  shown: History['shown'],
  source: PromptSource,
  now: number,
): boolean => {
  const thisWeek = shown.filter((s) => now - s.at < WEEK_MS);
  return (
    thisWeek.length < MAX_PROMPTS_PER_WEEK &&
    thisWeek.every((s) => s.source !== source && now - s.at >= MIN_GAP_MS)
  );
};

const isFocusModeOpen = () => {
  try {
    return localStorage.getItem('focus_mode_open') === 'true';
  } catch {
    return false;
  }
};

/** A dialog or menu is open (MUI keeps some closed ones mounted, hidden). */
const isSomethingOpen = () =>
  document.querySelector(
    '.MuiModal-root:not(.MuiModal-hidden), [role="dialog"][aria-modal="true"]',
  ) !== null;

let userId: string | null = null;
let snapshot: Snapshot = { prompt: null, manualOpen: false };
let pending: ReturnType<typeof setTimeout> | null = null;
/** Set while Lumina's chat is on screen: whether it can ask right now. */
let chatGuard: (() => boolean) | null = null;
const listeners = new Set<Listener>();

const update = (next: Partial<Snapshot>) => {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((listener) => listener());
};

const cancelPending = () => {
  if (pending) clearTimeout(pending);
  pending = null;
};

const show = (source: PromptSource) => {
  if (!userId) return;
  const now = Date.now();
  const history = readHistory(userId);
  if (!mayPrompt(history.shown, source, now)) return;
  const saved = safeSetItem(
    storageKey(userId),
    JSON.stringify({
      ...history,
      shown: [
        ...history.shown.filter((s) => now - s.at < WEEK_MS),
        { source, at: now },
      ],
    }),
  );
  // Nowhere to remember it was asked: don't ask, or it would every time.
  if (saved) update({ prompt: { source, touched: false } });
};

const request = (source: PromptSource) => {
  if (!userId || pending || snapshot.prompt || snapshot.manualOpen) return;
  if (!mayPrompt(readHistory(userId).shown, source, Date.now())) return;

  const deadline = Date.now() + MAX_WAIT_MS;
  const attempt = () => {
    pending = null;
    // The user went on with the chat: the moment is gone.
    if (source === 'lumina' && !chatGuard?.()) return;
    // A new session started: never during it.
    if (isFocusModeOpen() || snapshot.manualOpen) return;
    if (!isSomethingOpen()) {
      show(source);
    } else if (Date.now() < deadline) {
      pending = setTimeout(attempt, PROMPT_DELAY_MS);
    }
  };
  pending = setTimeout(attempt, PROMPT_DELAY_MS);
};

export const feedbackPromptService = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => snapshot,

  /** Who is signed in; null stops everything. */
  setUser(id: string | null) {
    if (id === userId) return;
    cancelPending();
    userId = id;
    update({ prompt: null, manualOpen: false });
  },

  focusSessionCompleted() {
    request('after_focus_session');
  },

  /** A task was marked as done, from anywhere in the app. */
  taskCompleted(taskId: string) {
    // Done from focus mode: that's a session, asked about on its own.
    if (!userId || isFocusModeOpen()) return;
    const day = localDay(Date.now());
    const history = readHistory(userId);
    const ids = history.tasks.day === day ? history.tasks.ids : [];
    if (ids.includes(taskId)) return;
    const tasks = { day, ids: [...ids, taskId] };
    safeSetItem(storageKey(userId), JSON.stringify({ ...history, tasks }));
    if (tasks.ids.length >= TASKS_BEFORE_PROMPT) request('after_task');
  },

  /** Lumina did something useful; asks only if its chat is on screen. */
  luminaHelped() {
    if (chatGuard?.()) request('lumina');
  },

  /** The chat, while mounted, says whether it can be interrupted. */
  setChatGuard(guard: (() => boolean) | null) {
    chatGuard = guard;
  },

  /** The user started answering. */
  touch() {
    if (snapshot.prompt && !snapshot.prompt.touched) {
      update({ prompt: { ...snapshot.prompt, touched: true } });
    }
  },

  dismiss() {
    if (snapshot.prompt) update({ prompt: null });
  },

  openManual() {
    cancelPending();
    update({ prompt: null, manualOpen: true });
  },

  closeManual() {
    update({ manualOpen: false });
  },
};
