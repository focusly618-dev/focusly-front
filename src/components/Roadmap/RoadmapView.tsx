import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  alpha,
  Box,
  Button,
  ButtonBase,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import type {
  RoadmapDates,
  RoadmapItem,
  RoadmapScale,
  RoadmapWindow,
} from './roadmap.types';
import {
  addDays,
  daysBetween,
  groupItems,
  isOverdue,
  monthSegments,
  placeOn,
  SCALES,
  spanOf,
  startOfDay,
  windowLabel,
} from './roadmap.utils';
import { RoadmapDatesPopover } from './RoadmapDatesPopover';

export interface RoadmapViewProps {
  items: RoadmapItem[];
  /** Open tasks with no date at all: they can't be drawn. */
  undatedCount: number;
  window: RoadmapWindow;
  scale: RoadmapScale;
  onScaleChange: (scale: RoadmapScale) => void;
  onShift: (direction: -1 | 1) => void;
  onToday: () => void;
  /** Another window is loading: the current one stays, dimmed. */
  loading?: boolean;
  onOpenTask: (id: string) => void;
  onSaveDates: (id: string, changes: Partial<RoadmapDates>) => Promise<void>;
}

const LABEL_WIDTH = { xs: 150, md: 240 };
const HEADER_HEIGHT = 48;
const GROUP_HEIGHT = 34;
const ROW_HEIGHT = 34;
const BAR_HEIGHT = 18;

const stickyLabelSx = {
  position: 'sticky',
  left: 0,
  zIndex: 3,
  flexShrink: 0,
  width: LABEL_WIDTH,
  bgcolor: 'background.paper',
  borderRight: 1,
  borderColor: 'divider',
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 2,
  boxSizing: 'border-box',
} as const;

/** Tasks on a timeline, a row each, grouped (by project, by document…). */
export const RoadmapView = ({
  items,
  undatedCount,
  window: win,
  scale,
  onScaleChange,
  onShift,
  onToday,
  loading = false,
  onOpenTask,
  onSaveDates,
}: RoadmapViewProps) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const lang = i18n.language;
  const [editing, setEditing] = useState<{
    item: RoadmapItem;
    anchor: HTMLElement;
  } | null>(null);

  const dayWidth = SCALES[scale].dayWidth;
  const timelineWidth = win.days * dayWidth;
  const today = startOfDay(new Date());
  const todayIndex = daysBetween(win.start, today);
  const showsToday = todayIndex >= 0 && todayIndex < win.days;

  const groups = useMemo(
    () => groupItems(items.filter((item) => placeOn(item, win))),
    [items, win],
  );
  const months = useMemo(() => monthSegments(win, lang), [win, lang]);
  const days = useMemo(
    () => Array.from({ length: win.days }, (_, i) => addDays(win.start, i)),
    [win],
  );

  const dayLabel = (d: Date) =>
    d.toLocaleDateString(lang, { day: 'numeric', month: 'short' });
  const rangeLabel = (item: RoadmapItem) => {
    const span = spanOf(item);
    if (!span) return '';
    return span.first.getTime() === span.last.getTime()
      ? dayLabel(span.first)
      : `${dayLabel(span.first)} → ${dayLabel(span.last)}`;
  };

  const faint = alpha(theme.palette.text.primary, 0.035);
  const primary = theme.palette.primary.main;
  const isDark = theme.palette.mode === 'dark';

  return (
    <Box
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: '14px',
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      {/* Period and scale */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.25,
          px: 2,
          py: 1.25,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              height: 34,
              border: 1,
              borderColor: 'divider',
              borderRadius: '10px',
            }}
          >
            <ButtonBase
              onClick={() => onShift(-1)}
              aria-label={t('roadmap.previous')}
              sx={{ width: 32, height: '100%', color: 'text.secondary' }}
            >
              <ChevronLeftIcon sx={{ fontSize: 18 }} />
            </ButtonBase>
            <Typography
              component="span"
              sx={{
                fontSize: '13px',
                fontWeight: 600,
                minWidth: 150,
                textAlign: 'center',
                color: 'text.primary',
                userSelect: 'none',
              }}
            >
              {windowLabel(win, lang)}
            </Typography>
            <ButtonBase
              onClick={() => onShift(1)}
              aria-label={t('roadmap.next')}
              sx={{ width: 32, height: '100%', color: 'text.secondary' }}
            >
              <ChevronRightIcon sx={{ fontSize: 18 }} />
            </ButtonBase>
          </Box>
          <Button
            variant="outlined"
            onClick={onToday}
            disabled={showsToday && todayIndex === 7}
            sx={{
              height: 34,
              borderRadius: '10px',
              borderColor: 'divider',
              color: 'text.primary',
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '13px',
              px: 1.5,
            }}
          >
            {t('calendar.today')}
          </Button>
        </Box>

        <ToggleButtonGroup
          exclusive
          size="small"
          value={scale}
          onChange={(_e, value: RoadmapScale | null) => {
            if (value) onScaleChange(value);
          }}
          sx={{
            p: '3px',
            gap: '2px',
            borderRadius: '10px',
            bgcolor: alpha(theme.palette.text.primary, 0.05),
            '& .MuiToggleButton-root': {
              border: 'none',
              borderRadius: '8px !important',
              px: 1.5,
              py: 0.5,
              fontSize: '12.5px',
              fontWeight: 500,
              textTransform: 'none',
              color: 'text.secondary',
            },
            '& .Mui-selected, & .Mui-selected:hover': {
              bgcolor: 'background.paper',
              color: 'primary.main',
              fontWeight: 600,
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
            },
          }}
        >
          <ToggleButton value="month">{t('roadmap.scale.month')}</ToggleButton>
          <ToggleButton value="quarter">
            {t('roadmap.scale.quarter')}
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Box
        sx={{
          overflowX: 'auto',
          opacity: loading ? 0.6 : 1,
          transition: 'opacity 0.2s',
        }}
      >
        <Box
          sx={{ position: 'relative', minWidth: '100%', width: 'max-content' }}
        >
          {/* Months and days */}
          <Box
            sx={{
              display: 'flex',
              height: HEADER_HEIGHT,
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            <Box sx={stickyLabelSx} />
            <Box sx={{ position: 'relative', width: timelineWidth }}>
              {months.map((m, i) => (
                <Typography
                  key={m.key}
                  noWrap
                  sx={{
                    position: 'absolute',
                    top: 6,
                    left: m.offset * dayWidth,
                    width: m.length * dayWidth,
                    px: 1,
                    boxSizing: 'border-box',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'text.secondary',
                    textTransform: 'capitalize',
                    borderLeft: i === 0 ? 0 : 1,
                    borderColor: 'divider',
                  }}
                >
                  {m.label}
                </Typography>
              ))}
              {days.map((d, i) => {
                const isToday = i === todayIndex;
                // Every day on the month scale; Mondays on the quarter's
                const labelled = scale === 'month' || d.getDay() === 1;
                if (!labelled) return null;
                return (
                  <Typography
                    key={i}
                    sx={{
                      position: 'absolute',
                      top: 26,
                      left: i * dayWidth,
                      width: scale === 'month' ? dayWidth : dayWidth * 7,
                      textAlign: scale === 'month' ? 'center' : 'left',
                      pl: scale === 'month' ? 0 : '2px',
                      fontSize: '11px',
                      lineHeight: '16px',
                      fontWeight: isToday ? 700 : 500,
                      color: isToday
                        ? 'primary.main'
                        : d.getDay() % 6 === 0
                          ? 'text.disabled'
                          : 'text.secondary',
                    }}
                  >
                    {d.getDate()}
                  </Typography>
                );
              })}
            </Box>
          </Box>

          {/* Weekends and today, under the bars */}
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              top: HEADER_HEIGHT,
              bottom: 0,
              left: LABEL_WIDTH,
              width: timelineWidth,
              pointerEvents: 'none',
            }}
          >
            {scale === 'month' &&
              days.map((d, i) =>
                d.getDay() % 6 === 0 ? (
                  <Box
                    key={i}
                    sx={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: i * dayWidth,
                      width: dayWidth,
                      bgcolor: faint,
                    }}
                  />
                ) : null,
              )}
            {showsToday && (
              <Box
                sx={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: todayIndex * dayWidth + dayWidth / 2 - 1,
                  width: 2,
                  bgcolor: alpha(primary, 0.5),
                }}
              />
            )}
          </Box>

          {groups.map((group) => {
            const color = group.color || primary;
            return (
              <Fragment key={group.id}>
                <Box sx={{ display: 'flex', height: GROUP_HEIGHT }}>
                  <Box sx={{ ...stickyLabelSx, pt: 1 }}>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '3px',
                        bgcolor: color,
                        flexShrink: 0,
                      }}
                    />
                    <Typography
                      noWrap
                      sx={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: 'text.primary',
                      }}
                    >
                      {group.label}
                    </Typography>
                    <Typography
                      sx={{ fontSize: '11.5px', color: 'text.disabled' }}
                    >
                      {group.items.length}
                    </Typography>
                  </Box>
                </Box>

                {group.items.map((item) => {
                  const place = placeOn(item, win);
                  if (!place) return null;
                  const overdue = isOverdue(item, today);
                  const range = rangeLabel(item);
                  const open = (el: HTMLElement) =>
                    setEditing({ item, anchor: el });
                  return (
                    <Box
                      key={item.id}
                      sx={{ display: 'flex', height: ROW_HEIGHT }}
                    >
                      <ButtonBase
                        onClick={(e) => open(e.currentTarget)}
                        sx={{
                          ...stickyLabelSx,
                          pl: 3.5,
                          justifyContent: 'flex-start',
                          '&:hover .roadmap-title': { color: 'primary.main' },
                        }}
                      >
                        <Typography
                          className="roadmap-title"
                          noWrap
                          sx={{
                            fontSize: '13px',
                            color: item.done ? 'text.disabled' : 'text.primary',
                            textDecoration: item.done ? 'line-through' : 'none',
                          }}
                        >
                          {item.title}
                        </Typography>
                      </ButtonBase>
                      <Box sx={{ position: 'relative', width: timelineWidth }}>
                        <Tooltip title={`${item.title} · ${range}`} arrow>
                          <ButtonBase
                            onClick={(e) => open(e.currentTarget)}
                            aria-label={`${item.title}: ${range}`}
                            sx={{
                              position: 'absolute',
                              zIndex: 1,
                              top: (ROW_HEIGHT - BAR_HEIGHT) / 2,
                              height: BAR_HEIGHT,
                              left: place.offset * dayWidth + 2,
                              width: Math.max(place.length * dayWidth - 4, 6),
                              overflow: 'hidden',
                              justifyContent: 'flex-start',
                              borderRadius: '6px',
                              borderTopLeftRadius: place.cutStart ? 0 : '6px',
                              borderBottomLeftRadius: place.cutStart
                                ? 0
                                : '6px',
                              borderTopRightRadius: place.cutEnd ? 0 : '6px',
                              borderBottomRightRadius: place.cutEnd ? 0 : '6px',
                              bgcolor: alpha(color, isDark ? 0.28 : 0.2),
                              border: '1px solid',
                              borderColor: overdue
                                ? 'error.main'
                                : alpha(color, 0.55),
                              opacity: item.done ? 0.45 : 1,
                              transition: 'filter 0.15s',
                              '&:hover': { filter: 'brightness(0.95)' },
                            }}
                          >
                            {item.progress !== null && (
                              <Box
                                sx={{
                                  height: '100%',
                                  width: `${Math.round(item.progress * 100)}%`,
                                  bgcolor: alpha(color, isDark ? 0.7 : 0.55),
                                }}
                              />
                            )}
                          </ButtonBase>
                        </Tooltip>
                      </Box>
                    </Box>
                  );
                })}
              </Fragment>
            );
          })}
        </Box>
      </Box>

      {groups.length === 0 && (
        <Box sx={{ px: 3, py: 5, textAlign: 'center' }}>
          <Typography
            sx={{ fontSize: '14px', fontWeight: 600, color: 'text.primary' }}
          >
            {t('roadmap.empty.title')}
          </Typography>
          <Typography
            sx={{ fontSize: '13px', color: 'text.secondary', mt: 0.5 }}
          >
            {t('roadmap.empty.hint')}
          </Typography>
        </Box>
      )}

      {undatedCount > 0 && (
        <Typography
          sx={{
            px: 2,
            py: 1.25,
            borderTop: 1,
            borderColor: 'divider',
            fontSize: '12px',
            color: 'text.secondary',
          }}
        >
          {t('roadmap.undated', { count: undatedCount })}
        </Typography>
      )}

      {editing && (
        <RoadmapDatesPopover
          key={editing.item.id}
          item={editing.item}
          anchorEl={editing.anchor}
          onClose={() => setEditing(null)}
          onOpenTask={onOpenTask}
          onSave={onSaveDates}
        />
      )}
    </Box>
  );
};
