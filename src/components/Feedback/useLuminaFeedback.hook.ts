import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { aiStreamService } from '@/services/aiStreamService';
import { feedbackPromptService } from '@/services/feedbackPromptService';
import { parseLuminaActions } from '@/utils/lumina/lumina';

/** Replies in a conversation before asking about it. */
export const REPLIES_BEFORE_PROMPT = 3;

interface LuminaFeedbackOptions {
  /** Nothing is being written: not by Lumina, not by the user. */
  isIdle: boolean;
  conversationId: string | null;
}

/**
 * Lumina's chat asking whether it helped: after a plan ran, or from the
 * third reply on. Going on with the chat takes the question away.
 */
export const useLuminaFeedback = ({
  isIdle,
  conversationId,
}: LuminaFeedbackOptions) => {
  const { prompt } = useSyncExternalStore(
    feedbackPromptService.subscribe,
    feedbackPromptService.getSnapshot,
  );
  const asking = prompt?.source === 'lumina';
  const untouched = asking && !prompt.touched;

  const isIdleRef = useRef(isIdle);
  useEffect(() => {
    isIdleRef.current = isIdle;
  }, [isIdle]);

  useEffect(() => {
    feedbackPromptService.setChatGuard(() => isIdleRef.current);
    return () => {
      feedbackPromptService.setChatGuard(null);
      if (feedbackPromptService.getSnapshot().prompt?.source === 'lumina') {
        feedbackPromptService.dismiss();
      }
    };
  }, []);

  useEffect(() => {
    if (untouched && !isIdle) feedbackPromptService.dismiss();
  }, [untouched, isIdle]);

  // Another conversation: the question was about the previous one. A new
  // chat getting its id is still the same one.
  const previousId = useRef(conversationId);
  useEffect(() => {
    const previous = previousId.current;
    previousId.current = conversationId;
    if (
      previous !== null &&
      previous !== conversationId &&
      feedbackPromptService.getSnapshot().prompt?.source === 'lumina'
    ) {
      feedbackPromptService.dismiss();
    }
  }, [conversationId]);

  const stoppedId = useRef<string | null>(null);
  /** The user cut the reply short: not the moment to ask about it. */
  const replyStopped = useCallback(() => {
    stoppedId.current = aiStreamService.getState().aiMsgId;
  }, []);

  useEffect(
    () =>
      aiStreamService.subscribe((event) => {
        if (event.type !== 'done' || event.aiMsgId === stoppedId.current) {
          return;
        }
        const replies = event.activeMessages.filter((m) => m.sender === 'ai');
        if (replies.length < REPLIES_BEFORE_PROMPT) return;
        // A plan to review comes first; it asks once it has run
        if (parseLuminaActions(event.accumulatedText).actions.length) return;
        // After the chat takes in that the reply ended
        setTimeout(() => feedbackPromptService.luminaHelped(), 0);
      }),
    [],
  );

  return { asking, replyStopped };
};
