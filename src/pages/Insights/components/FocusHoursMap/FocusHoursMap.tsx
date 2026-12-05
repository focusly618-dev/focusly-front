import React from 'react';
import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { surfaceColor } from '@/context';
import { SectionCard } from '../SectionCard/SectionCard';
import {
  formatDuration,
  formatHour,
  hourSpan,
  levelOf,
  weekdayShort,
} from '../../insightsFormat';
import type { FocusHourCell } from '../../useInsights.types';

export interface FocusHoursMapProps {
  cells: FocusHourCell[];
  /** Daily shows only that day's row */
  filter: string;
  /** 0 = Monday: the row a Daily view shows */
  weekday: number;
  goldenWindowStart: number | null;
}

const LIGHT = ['#eef1f4', '#c6ebdf', '#7fd0b4', '#2aa37f', '#00684f'];
const DARK = ['', '#0e3b2f', '#11604a', '#1f9a74', '#3fd3a2'];

export const FocusHoursMap: React.FC<FocusHoursMapProps> = ({
  cells,
  filter,
  weekday,
  goldenWindowStart,
}) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const palette = [
    // The empty cell follows the surface: navy in dark, gray in graydark
    surfaceColor(theme, '#1e2633', '#2a2b2e', LIGHT[0]),
    ...(theme.palette.mode === 'dark' ? DARK : LIGHT).slice(1),
  ];

  const [first, last] = hourSpan(cells);
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const days = filter === 'Daily' ? [weekday] : [0, 1, 2, 3, 4, 5, 6];
  const minutesAt = new Map(
    cells.map((c) => [`${c.weekday}-${c.hour}`, c.minutes]),
  );
  const max = Math.max(0, ...cells.map((c) => c.minutes));
  const inGoldenWindow = (hour: number) =>
    goldenWindowStart != null &&
    (hour === goldenWindowStart || hour === goldenWindowStart + 1);

  return (
    <SectionCard
      eyebrow={t('insightsPage.focusMap.eyebrow')}
      title={t('insightsPage.focusMap.title')}
      subtitle={t('insightsPage.focusMap.subtitle')}
      aside={
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            fontSize: '11.5px',
            color: 'text.secondary',
            flexShrink: 0,
          }}
        >
          {t('insightsPage.focusMap.less')}
          {palette.map((color) => (
            <Box
              key={color}
              sx={{
                width: 11,
                height: 11,
                borderRadius: '3px',
                bgcolor: color,
              }}
            />
          ))}
          {t('insightsPage.focusMap.more')}
        </Box>
      }
    >
      <Box
        role="grid"
        aria-label={t('insightsPage.focusMap.title')}
        sx={{
          display: 'grid',
          gridTemplateColumns: `36px repeat(${hours.length}, minmax(0, 1fr))`,
          gap: '4px',
          alignItems: 'center',
          mt: 'auto',
          mb: 'auto',
        }}
      >
        {days.map((day) => (
          <React.Fragment key={day}>
            <Typography sx={{ fontSize: '11.5px', color: 'text.secondary' }}>
              {weekdayShort(day, i18n.language)}
            </Typography>
            {hours.map((hour) => {
              const minutes = minutesAt.get(`${day}-${hour}`) ?? 0;
              const golden = inGoldenWindow(hour);
              return (
                <Tooltip
                  key={hour}
                  arrow
                  disableInteractive
                  title={`${weekdayShort(day, i18n.language)} ${formatHour(hour, i18n.language)} · ${
                    minutes > 0
                      ? formatDuration(minutes)
                      : t('insightsPage.focusMap.noFocus')
                  }`}
                >
                  <Box
                    role="gridcell"
                    data-level={levelOf(minutes, max)}
                    sx={{
                      height: filter === 'Daily' ? 44 : 28,
                      borderRadius: '5px',
                      bgcolor: palette[levelOf(minutes, max)],
                      outline: golden ? '2px solid #f59e0b' : 'none',
                      outlineOffset: '-2px',
                    }}
                  />
                </Tooltip>
              );
            })}
          </React.Fragment>
        ))}
        <Box />
        {hours.map((hour) => (
          <Typography
            key={hour}
            sx={{
              fontSize: '10.5px',
              color: 'text.disabled',
              textAlign: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            {hour % 2 === 0 ? `${hour}h` : ''}
          </Typography>
        ))}
      </Box>
      {goldenWindowStart != null && (
        <Typography sx={{ fontSize: '11.5px', color: 'text.secondary', mt: 2 }}>
          <Box
            component="span"
            sx={{
              display: 'inline-block',
              width: 10,
              height: 10,
              borderRadius: '3px',
              outline: '2px solid #f59e0b',
              outlineOffset: '-2px',
              mr: 0.75,
              verticalAlign: 'middle',
            }}
          />
          {t('insightsPage.focusMap.goldenLegend')}
        </Typography>
      )}
    </SectionCard>
  );
};
