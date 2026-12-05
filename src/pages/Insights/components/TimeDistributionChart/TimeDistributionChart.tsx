import React from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Typography, useTheme } from '@mui/material';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { surfaceColor } from '@/context';
import { SectionCard } from '../SectionCard/SectionCard';
import { CATEGORIES, formatDuration } from '../../insightsFormat';
import type { TimeDistributionChartProps } from './TimeDistributionChart.types';

export const TimeDistributionChart: React.FC<TimeDistributionChartProps> = ({
  data,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const entries = data.map((d) => ({
    ...d,
    label: t(`insightsPage.categories.${CATEGORIES[d.name]?.key ?? 'other'}`),
    color: CATEGORIES[d.name]?.color ?? '#94a3b8',
  }));
  const total = entries.reduce((sum, d) => sum + d.value, 0);
  const hasData = total > 0;
  const deep = entries.find((d) => d.name === 'Deep Work')?.value ?? 0;
  const deepShare = hasData ? Math.round((deep / total) * 100) : 0;
  const share = (value: number) =>
    hasData ? `${Math.round((value / total) * 100)}%` : '—';

  const chartData = hasData
    ? entries.filter((d) => d.value > 0)
    : [
        {
          name: 'empty',
          label: '',
          value: 1,
          color: surfaceColor(theme, '#1e293b', '#2a2b2e', '#f1f5f9'),
        },
      ];

  return (
    <SectionCard
      eyebrow={t('insightsPage.distribution.eyebrow')}
      title={t('ui.insights.timeDistribution')}
      help={t('insightsPage.distribution.help')}
    >
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 2,
        }}
      >
        <Box sx={{ position: 'relative', height: 180 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                innerRadius={62}
                outerRadius={84}
                paddingAngle={chartData.length > 1 ? 2 : 0}
                dataKey="value"
                stroke="none"
                startAngle={90}
                endAngle={-270}
                isAnimationActive={false}
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <Typography
              sx={{
                fontSize: '26px',
                fontWeight: 800,
                lineHeight: 1,
                color: hasData ? 'text.primary' : 'text.disabled',
              }}
            >
              {hasData ? `${deepShare}%` : '—'}
            </Typography>
            <Typography
              sx={{ fontSize: '11px', color: 'text.secondary', mt: 0.5 }}
            >
              {t('insightsPage.categories.deepWork').toLowerCase()}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {entries.map((item) => (
            <Box
              key={item.name}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '13px',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box
                  sx={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    bgcolor: item.color,
                  }}
                />
                <Typography sx={{ fontSize: '13px', color: 'text.primary' }}>
                  {item.label}
                </Typography>
              </Box>
              <Typography
                sx={{
                  fontSize: '13px',
                  color: 'text.secondary',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <Box
                  component="b"
                  sx={{ color: 'text.primary', fontWeight: 600, mr: 1 }}
                >
                  {share(item.value)}
                </Box>
                {formatDuration(item.value)}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </SectionCard>
  );
};
