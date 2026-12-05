import React from 'react';
import { Box, Card, Typography, type Theme } from '@mui/material';
import { useTranslation } from 'react-i18next';
import {
  AccessTime,
  CheckCircleOutline,
  Bolt,
  LocalFireDepartmentOutlined as FlameIcon,
} from '@mui/icons-material';
import { amber, brand, byMode, emerald, orange } from '@/styles/mui';
import { formatDuration, PERIOD_KEY } from '../../insightsFormat';
import type { StatsCardsProps } from './StatsCards.types';

const iconSx = { fontSize: 20 } as const;

type ModeColor = (theme: Theme) => string;
const EMPTY_VALUE = '—';

type Tone = 'up' | 'down' | 'muted';

interface CardData {
  title: string;
  value: string;
  unit?: string;
  note: React.ReactNode;
  tone: Tone;
  icon: React.ReactNode;
  iconBg: ModeColor;
}

const toneColor: Record<Tone, ModeColor | string> = {
  up: byMode(emerald[600], emerald[400]),
  down: byMode('#dc2626', '#f87171'),
  muted: 'text.secondary',
};

export const StatsCards: React.FC<StatsCardsProps> = ({
  summary,
  energyScore,
  filter,
}) => {
  const { t } = useTranslation();
  const noData = t('insightsStats.noData');
  const period = PERIOD_KEY[filter] ?? 'weekly';

  const focus = summary?.focusMinutes ?? 0;
  const before = summary?.previousFocusMinutes ?? null;
  const diff = before == null ? null : focus - before;
  const focusNote =
    diff == null
      ? focus > 0
        ? t(`insightsPage.noPrevious.${period}`)
        : noData
      : diff === 0
        ? t(`insightsPage.sameAs.${period}`)
        : `${diff > 0 ? '▲' : '▼'} ${formatDuration(Math.abs(diff))} ${t(`insightsPage.vs.${period}`)}`;

  const done = summary?.completedTasks ?? 0;
  const total = summary?.totalTasks ?? 0;
  const rate = total > 0 ? Math.round((done / total) * 100) : 0;

  const energy = energyScore.value === 'N/A' ? null : energyScore.value;
  const [energyValue, energyMax] = energy ? energy.split('/') : [null, null];

  const streak = summary?.streakDays ?? 0;
  const best = summary?.bestStreakDays ?? 0;

  const cards: CardData[] = [
    {
      title: t('ui.insights.totalFocus'),
      value: formatDuration(focus),
      note: focusNote,
      tone: diff == null || diff === 0 ? 'muted' : diff > 0 ? 'up' : 'down',
      icon: (
        <AccessTime sx={{ ...iconSx, color: byMode(brand.main, brand.dark) }} />
      ),
      iconBg: byMode(emerald[50], `${emerald[950]}99`),
    },
    {
      title: t('ui.insights.tasksDone'),
      value: `${rate}%`,
      unit: total > 0 ? t('insightsPage.tasksOf', { done, total }) : undefined,
      note:
        total > 0
          ? t('insightsPage.tasksLeft', { count: total - done })
          : noData,
      tone: 'muted',
      icon: (
        <CheckCircleOutline
          sx={{ ...iconSx, color: byMode(emerald[600], emerald[400]) }}
        />
      ),
      iconBg: byMode(emerald[50], `${emerald[950]}99`),
    },
    {
      title: t('ui.insights.energy'),
      value: energyValue ?? EMPTY_VALUE,
      unit: energyMax ? `/ ${energyMax}` : undefined,
      note: energy ? t('insightsPage.energyHint') : noData,
      tone: 'muted',
      icon: <Bolt sx={{ ...iconSx, color: amber[500] }} />,
      iconBg: byMode(amber[50], `${amber[950]}99`),
    },
    {
      title: t('insightsPage.streak'),
      value: String(streak),
      unit: t('insightsPage.daysInARow', { count: streak }),
      note:
        best > 0 ? (
          <>
            {t('insightsPage.bestStreak')}{' '}
            <Box component="b" sx={{ color: 'text.primary' }}>
              {t('insightsPage.days', { count: best })}
            </Box>
          </>
        ) : (
          t('insightsPage.streakStart')
        ),
      tone: 'muted',
      icon: (
        <FlameIcon
          sx={{ ...iconSx, color: byMode(orange[600], orange[400]) }}
        />
      ),
      iconBg: byMode(orange[50], `${orange[950]}99`),
    },
  ];

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, 1fr)',
          lg: 'repeat(4, 1fr)',
        },
        gap: 2,
      }}
    >
      {cards.map((card) => (
        <Card
          key={card.title}
          elevation={0}
          sx={{
            p: 2.25,
            borderRadius: '16px',
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              mb: 1.25,
            }}
          >
            <Typography
              component="span"
              sx={{
                fontSize: '10.5px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'text.secondary',
              }}
            >
              {card.title}
            </Typography>
            <Box
              sx={{
                p: 0.875,
                borderRadius: '12px',
                bgcolor: card.iconBg,
                display: 'flex',
              }}
            >
              {card.icon}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
            <Typography
              component="h3"
              sx={{
                m: 0,
                fontSize: { xs: '24px', sm: '30px' },
                lineHeight: 1.1,
                fontWeight: 800,
                letterSpacing: '-0.025em',
                color: 'text.primary',
              }}
            >
              {card.value}
            </Typography>
            {card.unit && (
              <Typography
                component="span"
                sx={{
                  fontSize: '14px',
                  fontWeight: 600,
                  color: 'text.secondary',
                }}
              >
                {card.unit}
              </Typography>
            )}
          </Box>
          <Typography
            sx={{
              mt: 1,
              fontSize: '12px',
              fontWeight: 600,
              color: toneColor[card.tone],
            }}
          >
            {card.note}
          </Typography>
        </Card>
      ))}
    </Box>
  );
};
