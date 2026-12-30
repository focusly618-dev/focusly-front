import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Dialog, IconButton, keyframes } from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import { surfaceColor } from '@/context';
import { useAppSelector } from '@/redux/hooks';
import { aiStreamService } from '@/services/aiStreamService';
import { editorAssistantService } from '@/services/editorAssistantService';
import {
  feedbackPromptService,
  type FeedbackPrompt,
} from '@/services/feedbackPromptService';
import { FeedbackForm } from './FeedbackForm';

/** An unanswered card goes away by itself. */
export const CARD_TIMEOUT_MS = 20_000;

const slideIn = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
`;

const subscribeMainChat = (onChange: () => void) =>
  aiStreamService.subscribe(() => onChange());

/** Room for Lumina's own indicators, which sit in the same corner. */
const useIndicatorsHeight = () => {
  const chatWriting = useSyncExternalStore(subscribeMainChat, () =>
    aiStreamService.isGenerating(),
  );
  const documents = useSyncExternalStore(
    editorAssistantService.subscribe,
    editorAssistantService.getBackgroundActivity,
  );
  return (chatWriting ? 64 : 0) + documents.length * 56;
};

const CloseButton = ({ onClick }: { onClick: () => void }) => {
  const { t } = useTranslation();
  return (
    <IconButton
      size="small"
      onClick={onClick}
      aria-label={t('common.close')}
      sx={{ position: 'absolute', top: 10, right: 10 }}
    >
      <CloseIcon sx={{ fontSize: 16 }} />
    </IconButton>
  );
};

const FeedbackCard = ({ prompt }: { prompt: FeedbackPrompt }) => {
  const { t } = useTranslation();
  const indicators = useIndicatorsHeight();
  const [isHovered, setIsHovered] = useState(false);
  const staysOpen = prompt.touched || isHovered;

  useEffect(() => {
    if (staysOpen) return;
    const timer = setTimeout(feedbackPromptService.dismiss, CARD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [staysOpen]);

  return (
    // Not a dialog: it never takes the keyboard focus or covers the page
    <Box
      role="region"
      aria-label={t('feedback.title')}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      sx={{
        position: 'fixed',
        right: { xs: 12, sm: 24 },
        // Below md the navigation bar is at the bottom
        bottom: { xs: 92 + indicators, md: 24 + indicators },
        width: 336,
        maxWidth: 'calc(100vw - 24px)',
        // Under dialogs and menus (1300), if one opens later
        zIndex: 1250,
        p: 2,
        borderRadius: '14px',
        border: '1px solid',
        borderColor: 'divider',
        color: 'text.primary',
        bgcolor: (theme) =>
          surfaceColor(theme, '#17181c', '#242425', '#ffffff'),
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
        animation: `${slideIn} 0.25s ease-out`,
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    >
      <CloseButton onClick={feedbackPromptService.dismiss} />
      <FeedbackForm
        source={prompt.source}
        onTouched={feedbackPromptService.touch}
        onSent={feedbackPromptService.dismiss}
      />
    </Box>
  );
};

/**
 * Asks for an opinion after a focus session or the day's third task, and
 * opens the form from the sidebar. Lumina asks inside its own chat
 * (LuminaFeedback). When and how often: feedbackPromptService.
 */
export const FeedbackHost = () => {
  const { t } = useTranslation();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const { prompt, manualOpen } = useSyncExternalStore(
    feedbackPromptService.subscribe,
    feedbackPromptService.getSnapshot,
  );

  useEffect(() => {
    feedbackPromptService.setUser(userId);
    return () => feedbackPromptService.setUser(null);
  }, [userId]);

  return (
    <>
      {prompt && prompt.source !== 'lumina' && <FeedbackCard prompt={prompt} />}
      <Dialog
        open={manualOpen}
        onClose={feedbackPromptService.closeManual}
        aria-label={t('feedback.title')}
        slotProps={{
          paper: {
            sx: {
              width: 400,
              p: 2.5,
              borderRadius: '16px',
              backgroundImage: 'none',
            },
          },
        }}
      >
        <CloseButton onClick={feedbackPromptService.closeManual} />
        <FeedbackForm
          source="manual"
          onSent={feedbackPromptService.closeManual}
        />
      </Dialog>
    </>
  );
};
