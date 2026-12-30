import { useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  TextField,
  Typography,
  alpha,
} from '@mui/material';
import {
  MAX_FEEDBACK_COMMENT,
  sendFeedback,
  type FeedbackCategory,
  type FeedbackSource,
} from '@/api/Feedback/feedbackApi';
import { getFriendlyErrorMessage } from '@/utils/errors/interpretError';
import { notify } from '@/utils/notifications/notify';

const BRAND = '#008767';
const SCORES = [1, 2, 3, 4, 5];
const CATEGORIES: FeedbackCategory[] = ['bug', 'idea', 'praise', 'other'];

interface FeedbackFormProps {
  source: FeedbackSource;
  onSent: () => void;
  /** The user picked a score. */
  onTouched?: () => void;
}

/**
 * A score first, alone, so answering takes one click to start; what it's
 * about and a comment (both optional) appear once it's picked.
 */
export const FeedbackForm = ({
  source,
  onSent,
  onTouched,
}: FeedbackFormProps) => {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const questionId = useId();
  const [score, setScore] = useState<number | null>(null);
  const [category, setCategory] = useState<FeedbackCategory | null>(null);
  const [comment, setComment] = useState('');
  const [isSending, setIsSending] = useState(false);

  const submit = async () => {
    if (score === null || isSending) return;
    setIsSending(true);
    // Only the section: the rest of the URL names the user's own documents
    const tab = new URLSearchParams(search).get('tab');
    try {
      await sendFeedback({
        score,
        source,
        category: category ?? undefined,
        comment: comment.trim() || undefined,
        page: tab ? `${pathname}?tab=${tab}` : pathname,
      });
      notify.success({ title: t('feedback.thanks') });
      onSent();
    } catch (err) {
      notify.error({
        title: t('feedback.sendFailed'),
        description: getFriendlyErrorMessage(err),
      });
      setIsSending(false);
    }
  };

  return (
    <Box>
      <Typography
        id={questionId}
        sx={{ fontSize: '0.875rem', fontWeight: 600, pr: 3.5 }}
      >
        {t(`feedback.question.${source}`)}
      </Typography>

      <Box
        role="group"
        aria-labelledby={questionId}
        sx={{ display: 'flex', gap: 0.75, mt: 1.25 }}
      >
        {SCORES.map((value) => {
          const selected = value === score;
          return (
            <ButtonBase
              key={value}
              onClick={() => {
                setScore(value);
                onTouched?.();
              }}
              aria-pressed={selected}
              aria-label={t('feedback.scoreLabel', { score: value })}
              sx={{
                flex: 1,
                maxWidth: 56,
                height: 36,
                borderRadius: '8px',
                border: '1px solid',
                borderColor: selected ? BRAND : 'divider',
                bgcolor: selected ? BRAND : 'transparent',
                color: selected ? '#fff' : 'text.primary',
                fontSize: '0.875rem',
                fontWeight: 600,
                '&:hover': {
                  borderColor: BRAND,
                  bgcolor: selected ? BRAND : alpha(BRAND, 0.1),
                },
                '&.Mui-focusVisible': {
                  outline: `2px solid ${BRAND}`,
                  outlineOffset: 2,
                },
              }}
            >
              {value}
            </ButtonBase>
          );
        })}
      </Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          maxWidth: 304,
          mt: 0.5,
          color: 'text.secondary',
          fontSize: '0.6875rem',
        }}
      >
        <span>{t('feedback.low')}</span>
        <span>{t('feedback.high')}</span>
      </Box>

      {score !== null && (
        <Box sx={{ mt: 1.5 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {CATEGORIES.map((value) => (
              <Chip
                key={value}
                size="small"
                label={t(`feedback.category.${value}`)}
                variant={value === category ? 'filled' : 'outlined'}
                color={value === category ? 'primary' : 'default'}
                aria-pressed={value === category}
                onClick={() => setCategory(value === category ? null : value)}
              />
            ))}
          </Box>
          <TextField
            multiline
            minRows={2}
            maxRows={5}
            fullWidth
            size="small"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('feedback.commentPlaceholder')}
            slotProps={{
              htmlInput: {
                maxLength: MAX_FEEDBACK_COMMENT,
                'aria-label': t('feedback.commentPlaceholder'),
              },
            }}
            sx={{ mt: 1.25, '& textarea': { fontSize: '0.8125rem' } }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.25 }}>
            <Button
              variant="contained"
              size="small"
              disableElevation
              disabled={isSending}
              onClick={() => void submit()}
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: '8px',
                bgcolor: BRAND,
                color: '#fff',
                '&:hover': { bgcolor: '#007357' },
              }}
            >
              {t('feedback.send')}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};
