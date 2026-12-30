import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, IconButton } from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import { feedbackPromptService } from '@/services/feedbackPromptService';
import { FeedbackForm } from './FeedbackForm';

/** Lumina's question, in the conversation under its last reply. */
export const LuminaFeedback = () => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  // It appears below what's on screen, and grows once a score is picked:
  // keep all of it in view, or its send button stays hidden
  useEffect(() => {
    const card = ref.current;
    if (!card) return;
    const reveal = () => card.scrollIntoView?.({ block: 'nearest' });
    reveal();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(reveal);
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <Box
      ref={ref}
      role="region"
      aria-label={t('feedback.title')}
      sx={{
        position: 'relative',
        maxWidth: 400,
        // In line with the reply, past Lumina's avatar
        ml: { xs: 0, md: '46px' },
        p: 1.75,
        borderRadius: '12px',
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <IconButton
        size="small"
        onClick={feedbackPromptService.dismiss}
        aria-label={t('common.close')}
        sx={{ position: 'absolute', top: 8, right: 8 }}
      >
        <CloseIcon sx={{ fontSize: 16 }} />
      </IconButton>
      <FeedbackForm
        source="lumina"
        onTouched={feedbackPromptService.touch}
        onSent={feedbackPromptService.dismiss}
      />
    </Box>
  );
};
