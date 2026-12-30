import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  sendFeedback: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock('@/api/Feedback/feedbackApi', () => ({
  MAX_FEEDBACK_COMMENT: 2000,
  sendFeedback: mocks.sendFeedback,
}));
vi.mock('@/utils/notifications/notify', () => ({
  notify: { success: mocks.success, error: mocks.error },
}));
vi.mock('@/utils/errors/interpretError', () => ({
  getFriendlyErrorMessage: () => 'friendly',
}));
vi.mock('@/redux/hooks', () => ({
  useAppSelector: (select: (s: unknown) => unknown) =>
    select({ auth: { user: { id: 'user-1' } } }),
}));
vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, o?: { score?: number }) =>
      o?.score ? `${key}:${o.score}` : key,
  }),
}));

const { FeedbackHost, CARD_TIMEOUT_MS } =
  await import('@/components/Feedback/FeedbackHost');
const { useLuminaFeedback } =
  await import('@/components/Feedback/useLuminaFeedback.hook');
const { LuminaFeedback } = await import('@/components/Feedback/LuminaFeedback');
const { feedbackPromptService: service, PROMPT_DELAY_MS } =
  await import('@/services/feedbackPromptService');
const { aiStreamService } = await import('@/services/aiStreamService');

const QUESTION = 'feedback.question.after_focus_session';
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const score = (n: number) =>
  fireEvent.click(screen.getByLabelText(`feedback.scoreLabel:${n}`));

const Chat = ({ idle }: { idle: boolean }) => {
  const { asking } = useLuminaFeedback({ isIdle: idle, conversationId: 'c1' });
  return asking ? <LuminaFeedback /> : null;
};

const ui = (idle = true, chat = false) => (
  <MemoryRouter initialEntries={['/dashboard?tab=Tasks&workspaceId=secret']}>
    <FeedbackHost />
    {chat && <Chat idle={idle} />}
  </MemoryRouter>
);

const reply = async (text = 'Hi', replies = 3) => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
  await act(async () => {
    await aiStreamService.startStream(
      'c1',
      `ai-${replies}`,
      Promise.resolve(stream),
      Array.from({ length: replies }, (_, i) => ({
        id: `ai-${i + 1}`,
        sender: 'ai',
        text: '',
      })),
    );
  });
};

describe('Feedback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.sendFeedback.mockResolvedValue(undefined);
  });
  afterEach(() => {
    service.setUser(null);
    vi.useRealTimers();
  });

  it('shows the card without taking the focus, and it leaves by itself', async () => {
    render(ui());
    act(() => service.focusSessionCompleted());
    await tick(PROMPT_DELAY_MS);
    expect(screen.getByText(QUESTION)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body).toHaveFocus();
    expect(screen.queryByText('feedback.send')).not.toBeInTheDocument();

    await tick(CARD_TIMEOUT_MS);
    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
    expect(mocks.sendFeedback).not.toHaveBeenCalled();
  });

  it('stays once answering and sends the score with where it came from', async () => {
    render(ui());
    act(() => service.focusSessionCompleted());
    await tick(PROMPT_DELAY_MS);
    score(4);
    await tick(CARD_TIMEOUT_MS * 2);
    fireEvent.click(screen.getByText('feedback.category.idea'));
    fireEvent.change(screen.getByLabelText('feedback.commentPlaceholder'), {
      target: { value: ' More themes ' },
    });
    fireEvent.click(screen.getByText('feedback.send'));
    await tick(0);

    expect(mocks.sendFeedback).toHaveBeenCalledWith({
      score: 4,
      source: 'after_focus_session',
      category: 'idea',
      comment: 'More themes',
      page: '/dashboard?tab=Tasks',
    });
    expect(mocks.success).toHaveBeenCalled();
    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
  });

  it('keeps what was written when sending fails', async () => {
    mocks.sendFeedback.mockRejectedValue(new Error('down'));
    render(ui());
    act(() => service.openManual());
    score(2);
    fireEvent.change(screen.getByLabelText('feedback.commentPlaceholder'), {
      target: { value: 'Broken' },
    });
    fireEvent.click(screen.getByText('feedback.send'));
    await tick(0);
    expect(mocks.error).toHaveBeenCalled();
    expect(screen.getByDisplayValue('Broken')).toBeInTheDocument();
    expect(screen.getByText('feedback.send')).toBeEnabled();
  });

  it("asks in Lumina's chat from the third reply, until the user goes on", async () => {
    const { rerender } = render(ui(true, true));
    await reply('Hi', 2);
    await tick(PROMPT_DELAY_MS);
    expect(screen.queryByText('feedback.question.lumina')).toBeNull();

    await reply('Hi', 3);
    await tick(PROMPT_DELAY_MS);
    expect(screen.getAllByText('feedback.question.lumina')).toHaveLength(1);

    rerender(ui(false, true)); // typing
    expect(screen.queryByText('feedback.question.lumina')).toBeNull();
  });

  it('keeps the question in the chat once a score is picked', async () => {
    const { rerender } = render(ui(true, true));
    await reply();
    await tick(PROMPT_DELAY_MS);
    score(5);
    rerender(ui(false, true));
    expect(screen.getByText('feedback.send')).toBeInTheDocument();
  });
});
