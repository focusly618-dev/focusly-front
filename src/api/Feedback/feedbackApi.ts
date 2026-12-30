import axios from '@/api/axiosInstance';

/** Where an opinion comes from. */
export type FeedbackSource =
  | 'manual'
  | 'after_focus_session'
  | 'after_task'
  | 'lumina';

export type FeedbackCategory = 'bug' | 'idea' | 'praise' | 'other';

export interface FeedbackInput {
  /** 1 to 5. */
  score: number;
  comment?: string;
  category?: FeedbackCategory;
  source: FeedbackSource;
  page?: string;
}

export const MAX_FEEDBACK_COMMENT = 2000;

export const sendFeedback = async (input: FeedbackInput): Promise<void> => {
  await axios.post('/feedback', input);
};
