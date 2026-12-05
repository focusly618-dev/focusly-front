import React from 'react';
import { Box, Button, Card, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { PERIOD_KEY } from '../../insightsFormat';

export interface InsightsEmptyStateProps {
  filter: string;
  /** A past period: there's nothing to start, only to look elsewhere */
  isPast: boolean;
  onStartFocus?: () => void;
  onPlanDay?: () => void;
}

/** One card instead of empty charts, saying what fills the page. */
export const InsightsEmptyState: React.FC<InsightsEmptyStateProps> = ({
  filter,
  isPast,
  onStartFocus,
  onPlanDay,
}) => {
  const { t } = useTranslation();
  const period = PERIOD_KEY[filter] ?? 'weekly';
  const steps = ['focus', 'tasks', 'back'] as const;

  return (
    <Card
      elevation={0}
      sx={{
        borderRadius: '16px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 1.25,
        px: 3,
        py: { xs: 5, sm: 7 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr',
          gap: 2,
          width: '100%',
          maxWidth: 680,
          mb: 3,
          opacity: 0.6,
          '& > div': {
            height: 64,
            borderRadius: '12px',
            background: (theme) =>
              `repeating-linear-gradient(90deg, ${theme.palette.action.hover} 0 18px, transparent 18px 22px)`,
          },
        }}
      >
        <div />
        <div />
        <div />
        <div />
      </Box>

      <Typography component="h2" sx={{ fontSize: '22px', fontWeight: 800 }}>
        {isPast
          ? t('insightsPage.empty.pastTitle')
          : t(`insightsPage.empty.title.${period}`)}
      </Typography>
      <Typography
        sx={{
          maxWidth: 480,
          fontSize: '14px',
          lineHeight: 1.55,
          color: 'text.secondary',
        }}
      >
        {isPast
          ? t('insightsPage.empty.pastBody')
          : t('insightsPage.empty.body')}
      </Typography>

      {!isPast && (
        <>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              mt: 1.5,
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            {onStartFocus && (
              <Button
                variant="contained"
                disableElevation
                onClick={onStartFocus}
                sx={{
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                {t('insightsPage.empty.startFocus')}
              </Button>
            )}
            {onPlanDay && (
              <Button
                variant="outlined"
                onClick={onPlanDay}
                sx={{
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 600,
                  color: 'text.primary',
                  borderColor: 'divider',
                }}
              >
                {t('insightsPage.empty.planDay')}
              </Button>
            )}
          </Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 190px)' },
              gap: 1.5,
              mt: 3,
            }}
          >
            {steps.map((step, i) => (
              <Box
                key={step}
                sx={{
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: '12px',
                  p: 1.5,
                  textAlign: 'left',
                }}
              >
                <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>
                  {i + 1} · {t(`insightsPage.empty.steps.${step}.title`)}
                </Typography>
                <Typography
                  sx={{ fontSize: '12.5px', color: 'text.secondary', mt: 0.25 }}
                >
                  {t(`insightsPage.empty.steps.${step}.body`)}
                </Typography>
              </Box>
            ))}
          </Box>
        </>
      )}
    </Card>
  );
};
