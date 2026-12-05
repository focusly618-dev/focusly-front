import React from 'react';
import {
  Box,
  Button,
  ButtonBase,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useTheme,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import {
  FileDownloadOutlined,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import { surfaceColor } from '@/context';
import { PERIOD_KEY } from '../../insightsFormat';
import type { InsightsHeaderProps } from './InsightsHeader.types';

const pillSx = {
  height: 36,
  borderRadius: '10px',
  border: 1,
  borderColor: 'divider',
} as const;

const buttonSx = {
  ...pillSx,
  px: 1.75,
  fontSize: '13px',
  fontWeight: 600,
  textTransform: 'none',
  color: 'text.primary',
  bgcolor: 'background.paper',
  whiteSpace: 'nowrap',
  '&:hover': { bgcolor: 'action.hover', borderColor: 'divider' },
} as const;

const arrowSx = {
  width: 32,
  height: '100%',
  color: 'text.secondary',
  '&.Mui-disabled': { opacity: 0.35 },
} as const;

export const InsightsHeader: React.FC<InsightsHeaderProps> = ({
  filter,
  filters,
  onFilterChange,
  baseDate,
  onNavigate,
  onReset,
  periodLabel,
  onExport,
  canExport,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const period = PERIOD_KEY[filter] ?? 'weekly';
  const segmentBg = surfaceColor(
    theme,
    'rgba(30, 41, 59, 0.6)',
    'rgba(36, 36, 37, 0.6)',
    '#eef0f3',
  );
  const selectedBg = surfaceColor(theme, '#334155', '#2A2A2C', '#ffffff');

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', lg: 'row' },
        alignItems: { lg: 'flex-end' },
        justifyContent: 'space-between',
        gap: 2,
        mb: 1,
      }}
    >
      <Box>
        <Typography
          component="h1"
          sx={{
            m: 0,
            fontSize: { xs: '24px', sm: '30px' },
            lineHeight: 1.15,
            fontWeight: 800,
            letterSpacing: '-0.025em',
            color: 'text.primary',
          }}
        >
          {t('insightsHeader.title')}
        </Typography>
        <Typography
          sx={{ mt: 0.5, fontSize: '13.5px', color: 'text.secondary' }}
        >
          {t(`insightsHeader.subtitles.${period}`)}
        </Typography>
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.25,
        }}
      >
        <ToggleButtonGroup
          exclusive
          disabled={disabled}
          value={filter}
          onChange={(_e, value: string | null) => {
            if (value) onFilterChange(value);
          }}
          sx={{
            p: '3px',
            gap: '2px',
            borderRadius: '10px',
            bgcolor: segmentBg,
          }}
        >
          {filters.map((f) => (
            <ToggleButton
              key={f}
              value={f}
              disableRipple
              sx={{
                px: 1.75,
                py: 0.75,
                border: 'none',
                borderRadius: '8px !important',
                fontSize: '13px',
                fontWeight: 500,
                lineHeight: '16px',
                textTransform: 'none',
                color: 'text.secondary',
                '&.Mui-selected, &.Mui-selected:hover': {
                  bgcolor: selectedBg,
                  color: 'primary.main',
                  fontWeight: 600,
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
                },
              }}
            >
              {t(`insightsHeader.periods.${PERIOD_KEY[f] ?? 'weekly'}`)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        <Box
          sx={{
            ...pillSx,
            display: 'flex',
            alignItems: 'center',
            bgcolor: 'background.paper',
          }}
        >
          <ButtonBase
            onClick={() => onNavigate('prev')}
            disabled={disabled || !baseDate}
            aria-label={t(`insightsHeader.previous.${period}`)}
            sx={arrowSx}
          >
            <ChevronLeftIcon sx={{ fontSize: 18 }} />
          </ButtonBase>
          <Typography
            component="span"
            sx={{
              fontSize: '13px',
              fontWeight: 600,
              minWidth: 128,
              textAlign: 'center',
              userSelect: 'none',
              color: 'text.primary',
            }}
          >
            {periodLabel}
          </Typography>
          <ButtonBase
            onClick={() => onNavigate('next')}
            aria-label={t(`insightsHeader.next.${period}`)}
            disabled={disabled || !baseDate}
            sx={arrowSx}
          >
            <ChevronRightIcon sx={{ fontSize: 18 }} />
          </ButtonBase>
        </Box>

        <Button
          variant="outlined"
          onClick={onReset}
          disabled={disabled || !baseDate}
          sx={buttonSx}
        >
          {t('calendar.today')}
        </Button>

        <Button
          variant="outlined"
          onClick={onExport}
          disabled={disabled || !canExport}
          startIcon={<FileDownloadOutlined sx={{ fontSize: 16 }} />}
          sx={{ ...buttonSx, '& .MuiButton-startIcon': { mr: 0.5 } }}
        >
          {t('insightsHeader.exportCsv')}
        </Button>
      </Box>
    </Box>
  );
};
