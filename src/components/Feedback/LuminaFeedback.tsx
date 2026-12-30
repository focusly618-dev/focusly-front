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

  // It appears below what's on screen
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  return (
    <Box
      ref={ref}
      role="region"
      aria-label={t('feedback.title')}
      sx={{
        position: 'relative',
        maxWidth: 400,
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
