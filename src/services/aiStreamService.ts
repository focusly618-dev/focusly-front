import i18n from '@/i18n';
import { getFriendlyErrorMessage } from '@/utils/errors/interpretError';
export type AIStreamEventType = 'chunk' | 'done' | 'error';

export interface StreamableMessage {
  id: string;
  sender?: string;
  text: string;
  rawContent?: string;
  html?: string;
  actions?: unknown;
  attachedFiles?: unknown;
}

export interface AIStreamEvent {
  type: AIStreamEventType;
  chunk?: string;
  accumulatedText: string;
  conversationId: string;
  aiMsgId: string;
  activeMessages: StreamableMessage[];
  error?: Error | string;
  /** What the user reads for the error, translated. */
  friendlyError?: string;
}

export type AIStreamListener = (event: AIStreamEvent) => void;

export interface AIStreamState {
  isGenerating: boolean;
  conversationId: string | null;
  aiMsgId: string | null;
  accumulatedText: string;
  activeMessages: StreamableMessage[];
  status: 'idle' | 'streaming' | 'completed' | 'error';
  error: string | null;
}

class AIStreamService {
  private state: AIStreamState = {
    isGenerating: false,
    conversationId: null,
    aiMsgId: null,
    accumulatedText: '',
    activeMessages: [],
    status: 'idle',
    error: null,
  };

  private listeners = new Set<AIStreamListener>();

  getState(): Readonly<AIStreamState> {
    return { ...this.state };
  }

  isGenerating(): boolean {
    return this.state.isGenerating;
  }

  isStreamingFor(conversationId: string | null): boolean {
    return (
      this.state.isGenerating &&
      (conversationId === null || this.state.conversationId === conversationId)
    );
  }

  getActiveMessages(): StreamableMessage[] {
    return this.state.activeMessages;
  }

  subscribe(listener: AIStreamListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(event: AIStreamEvent) {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error('[AIStreamService] Listener error:', err);
      }
    });
  }

  private currentReader: ReadableStreamDefaultReader<Uint8Array> | null = null;

  stopStream() {
    if (this.currentReader) {
      try {
        this.currentReader.cancel();
      } catch (err) {
        console.error('[AIStreamService] Error cancelling reader:', err);
      }
      this.currentReader = null;
    }
    if (this.state.isGenerating) {
      this.state.isGenerating = false;
      this.state.status = 'completed';
      this.notify({
        type: 'done',
        accumulatedText: this.state.accumulatedText,
        conversationId: this.state.conversationId || '',
        aiMsgId: this.state.aiMsgId || '',
        activeMessages: this.state.activeMessages,
      });
    }
  }

  async startStream(
    conversationId: string,
    aiMsgId: string,
    streamPromise: Promise<ReadableStream<Uint8Array>>,
    initialMessages: StreamableMessage[] = [],
  ): Promise<string> {
    this.state = {
      isGenerating: true,
      conversationId,
      aiMsgId,
      accumulatedText: '',
      activeMessages: [...initialMessages],
      status: 'streaming',
      error: null,
    };

    try {
      const stream = await streamPromise;
      const reader = stream.getReader();
      this.currentReader = reader;
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        this.state.accumulatedText += chunk;

        // Keep activeMessages up-to-date
        this.state.activeMessages = this.state.activeMessages.map((msg) =>
          msg.id === aiMsgId
            ? {
                ...msg,
                text: this.state.accumulatedText,
              }
            : msg,
        );

        this.notify({
          type: 'chunk',
          chunk,
          accumulatedText: this.state.accumulatedText,
          conversationId,
          aiMsgId,
          activeMessages: this.state.activeMessages,
        });
      }

      this.state.isGenerating = false;
      this.state.status = 'completed';
      this.currentReader = null;
      this.notify({
        type: 'done',
        accumulatedText: this.state.accumulatedText,
        conversationId,
        aiMsgId,
        activeMessages: this.state.activeMessages,
      });

      return this.state.accumulatedText;
    } catch (err: unknown) {
      this.currentReader = null;
      this.state.isGenerating = false;
      this.state.status = 'error';
      const errorMessage =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : 'Error streaming AI response';
      this.state.error = errorMessage;
      this.notify({
        type: 'error',
        error: this.state.error,
        friendlyError: getFriendlyErrorMessage(
          err,
          i18n.t('errors.chatFailed'),
        ),
        accumulatedText: this.state.accumulatedText,
        conversationId,
        aiMsgId,
        activeMessages: this.state.activeMessages,
      });
      throw err;
    }
  }

  reset() {
    this.state = {
      isGenerating: false,
      conversationId: null,
      aiMsgId: null,
      accumulatedText: '',
      activeMessages: [],
      status: 'idle',
      error: null,
    };
  }
}

export const aiStreamService = new AIStreamService();
