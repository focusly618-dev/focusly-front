import React from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Typography, useTheme, type Theme } from '@mui/material';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { surfaceColor } from '@/context';
import { SectionCard } from '../SectionCard/SectionCard';
import { brand, byMode } from '@/styles/mui';
import type {
  CustomTooltipProps,
  ProductivityTrendsChartProps,
} from './ProductivityTrendsChart.types';

const formatValue = (value: number) => {
  if (value === 0) return '0h';
  const totalMinutes = Math.round(value * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes > 0 ? `${minutes}m` : ''}`;
  return `${minutes}m`;
};

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  const { t } = useTranslation();
  const theme = useTheme();
  if (active && payload && payload.length) {
    return (
      <Box
        sx={{
          p: 1.5,
          border: 1,
          borderColor: 'divider',
          borderRadius: '12px',
          boxShadow:
            '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          backdropFilter: 'blur(12px)',
          bgcolor: surfaceColor(
            theme,
            'rgba(15, 23, 42, 0.95)',
            'rgba(36, 36, 37, 0.95)',
            'rgba(255, 255, 255, 0.95)',
          ),
        }}
      >
        <Typography
          sx={{
            fontSize: '12px',
            fontWeight: 700,
            mb: 0.75,
            color: 'text.primary',
          }}
        >
          {label}
        </Typography>
        {payload.map((item) => (
          <Box
            key={item.name}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: '12px',
              color: 'text.secondary',
            }}
          >
            <Box
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: item.color,
              }}
            />
            <Box component="span" sx={{ flex: 1 }}>
              {item.name === 'actual'
                ? t('ui.insights.actual')
                : t('ui.insights.target')}
              :
            </Box>
            <Box
              component="span"
              sx={{ fontWeight: 700, color: 'text.primary' }}
            >
              {formatValue(item.value)}
            </Box>
          </Box>
        ))}
      </Box>
    );
  }
  return null;
};

const axisTickColor = (theme: Theme) =>
  surfaceColor(theme, '#94a3b8', '#9C9CA1', '#94a3b8');

export const ProductivityTrendsChart: React.FC<
  ProductivityTrendsChartProps
> = ({ data }) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const legendDot = (
    color: string | ((theme: Theme) => string),
    label: string,
  ) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: color }} />
      <span>{label}</span>
    </Box>
  );

  return (
    <SectionCard
      eyebrow={t('insightsPage.trends.eyebrow')}
      title={t('ui.insights.trendsTitle')}
      subtitle={t('ui.insights.trendsSubtitle')}
      help={t('ui.insights.trendsHelp')}
      aside={
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            fontSize: '12px',
            fontWeight: 500,
            color: 'text.secondary',
            flexShrink: 0,
          }}
        >
          {legendDot(byMode(brand.main, brand.dark), t('ui.insights.actual'))}
          {legendDot('divider', t('ui.insights.target'))}
        </Box>
      }
    >
      <Box sx={{ width: '100%', flex: 1, minHeight: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#008767" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#008767" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke={theme.palette.divider}
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: axisTickColor(theme), fontSize: 11.5 }}
              dy={10}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tickFormatter={(v: number) => `${v}h`}
              tick={{ fill: axisTickColor(theme), fontSize: 11 }}
              width={40}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="planned"
              stroke={axisTickColor(theme)}
              strokeWidth={2}
              strokeDasharray="5 5"
              fill="none"
              animationDuration={800}
            />
            <Area
              type="monotone"
              dataKey="actual"
              stroke="#008767"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#colorActual)"
              dot={{
                r: 3.5,
                fill: theme.palette.background.paper,
                strokeWidth: 2,
              }}
              animationDuration={800}
            />
          </AreaChart>
        </ResponsiveContainer>
      </Box>
    </SectionCard>
  );
};
