import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  feedbackPromptService as service,
  MAX_WAIT_MS,
  PROMPT_DELAY_MS,
} from '@/services/feedbackPromptService';

const DAY = 24 * 60 * 60 * 1000;
const asked = () => service.getSnapshot().prompt?.source ?? null;
const wait = (ms = PROMPT_DELAY_MS) => vi.advanceTimersByTime(ms);
const later = (days: number) => vi.setSystemTime(Date.now() + days * DAY);

const completeTasks = (...ids: string[]) => ids.forEach(service.taskCompleted);

describe('feedbackPromptService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-04T10:00:00'));
    service.setUser('user-1');
  });

  afterEach(() => {
    service.setChatGuard(null);
    service.setUser(null);
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('asks a moment after a focus session', () => {
    service.focusSessionCompleted();
    expect(asked()).toBeNull();
    wait();
    expect(asked()).toBe('after_focus_session');
  });

  it("asks at the day's third task, counting each task once", () => {
    completeTasks('a', 'b', 'b');
    wait();
    expect(asked()).toBeNull();
    completeTasks('c');
    wait();
    expect(asked()).toBe('after_task');
  });

  it('starts counting tasks again each day', () => {
    completeTasks('a', 'b');
    later(1);
    completeTasks('c');
    wait();
    expect(asked()).toBeNull();
  });

  it('asks twice a week at most, two days apart and once per place', () => {
    service.focusSessionCompleted();
    wait();
    service.dismiss();

    later(1); // too soon
    completeTasks('a', 'b', 'c');
    wait();
    expect(asked()).toBeNull();

    later(1);
    service.focusSessionCompleted(); // the same place
    wait();
    expect(asked()).toBeNull();
    completeTasks('d', 'e', 'f');
    wait();
    expect(asked()).toBe('after_task');
    service.dismiss();

    later(3); // the week's two are used
    service.setChatGuard(() => true);
    service.luminaHelped();
    wait();
    expect(asked()).toBeNull();

    later(2.1); // the first one is over a week old
    service.luminaHelped();
    wait();
    expect(asked()).toBe('lumina');
  });

  it('counts per user', () => {
    service.focusSessionCompleted();
    wait();
    service.setUser('user-2');
    expect(asked()).toBeNull();
    service.focusSessionCompleted();
    wait();
    expect(asked()).toBe('after_focus_session');
  });

  it('never asks during a focus session', () => {
    localStorage.setItem('focus_mode_open', 'true');
    completeTasks('a', 'b', 'c');
    wait();
    expect(asked()).toBeNull();
  });

  it('waits for an open dialog to close, but not forever', () => {
    document.body.innerHTML = '<div class="MuiModal-root"></div>';
    service.focusSessionCompleted();
    wait();
    expect(asked()).toBeNull();
    document.body.innerHTML =
      '<div class="MuiModal-root MuiModal-hidden"></div>';
    wait();
    expect(asked()).toBe('after_focus_session');

    service.setUser('user-2');
    document.body.innerHTML = '<div role="dialog" aria-modal="true"></div>';
    service.focusSessionCompleted();
    wait(MAX_WAIT_MS + PROMPT_DELAY_MS);
    document.body.innerHTML = '';
    wait(MAX_WAIT_MS);
    expect(asked()).toBeNull();
  });

  it('asks about Lumina only with its chat on screen and idle', () => {
    service.luminaHelped();
    wait();
    expect(asked()).toBeNull();

    let idle = true;
    service.setChatGuard(() => idle);
    service.luminaHelped();
    idle = false; // started typing before the question came up
    wait();
    expect(asked()).toBeNull();
  });

  it("doesn't ask when it can't remember having asked", () => {
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    service.focusSessionCompleted();
    wait();
    expect(asked()).toBeNull();
    setItem.mockRestore();
  });

  it('opening the form by hand never uses up a prompt', () => {
    service.openManual();
    expect(service.getSnapshot().manualOpen).toBe(true);
    service.closeManual();
    service.focusSessionCompleted();
    wait();
    expect(asked()).toBe('after_focus_session');
  });
});
