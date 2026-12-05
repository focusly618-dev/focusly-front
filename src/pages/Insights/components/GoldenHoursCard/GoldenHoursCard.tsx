import React, { useState, useEffect } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import {
  Box,
  Typography,
  Tooltip,
  CircularProgress,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Divider,
} from '@mui/material';
import {
  AutoAwesome as SparklesIcon,
  Close as CloseIcon,
  WarningAmber as WarningAmberIcon,
  CheckCircleOutline as CheckCircleOutlineIcon,
  LightbulbOutlined as LightbulbIcon,
  Share as ShareIcon,
} from '@mui/icons-material';
import { useMutation } from '@apollo/client';
import { SectionCard } from '../SectionCard/SectionCard';
import { formatHour } from '../../insightsFormat';
import { createTimeBlock } from '@/api/TimeBlocks/timeBlocksApi';
import {
  fetchAIBehavioralPatterns,
  type PatternAnalysisData,
  type TimelineBlock,
} from '@/api/AI/apiAIInsights';
import { UPDATE_TASK } from '@/pages/Tasks/Tasks.graphql';
import { notify, getFriendlyErrorMessage } from '@/utils';
import { isPlanLimitError, offersPro } from '@/api/Billing/planLimit';
import { billingService } from '@/services/billingService';
import { useAppSelector } from '@/redux/hooks';
import i18n from '@/i18n';

export interface GoldenHoursCardProps {
  /** Local hour the best two hours start at; null without focus time */
  goldenWindowStart: number | null;
  /** Share of the period's focus time inside that window */
  goldenWindowShare: number | null;
}

const CACHE_KEY_PREFIX = 'focusly_ai_patterns_';
const CACHE_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

const TimelineView = ({ blocks }: { blocks: TimelineBlock[] }) => {
  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height: '34px',
        bgcolor: (theme) =>
          theme.palette.mode === 'dark'
            ? 'rgba(255, 255, 255, 0.05)'
            : 'rgba(0, 0, 0, 0.03)',
        borderRadius: '8px',
        overflow: 'hidden',
        mb: 1,
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      {blocks.map((block, idx) => {
        const left = (block.startHour / 24) * 100;
        const width = ((block.endHour - block.startHour) / 24) * 100;
        return (
          <Tooltip
            key={idx}
            title={`${block.label}: ${block.startHour}:00 - ${block.endHour}:00`}
            arrow
          >
            <Box
              sx={{
                position: 'absolute',
                left: `${left}%`,
                width: `${width}%`,
                height: '100%',
                bgcolor: block.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '10px',
                fontWeight: 700,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                px: 0.5,
                borderRight: '1px solid rgba(255, 255, 255, 0.15)',
              }}
            >
              {block.label}
            </Box>
          </Tooltip>
        );
      })}
    </Box>
  );
};

const HourMarkers = () => {
  const hours = [0, 4, 8, 12, 16, 20, 24];
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        px: 0.5,
        mt: 0.5,
        mb: 2,
      }}
    >
      {hours.map((h) => (
        <Typography
          key={h}
          variant="caption"
          sx={{ fontSize: '9px', color: 'text.secondary', fontWeight: 600 }}
        >
          {h === 24 ? '24:00' : `${h.toString().padStart(2, '0')}:00`}
        </Typography>
      ))}
    </Box>
  );
};

export const GoldenHoursCard: React.FC<GoldenHoursCardProps> = ({
  goldenWindowStart,
  goldenWindowShare,
}) => {
  const { t } = useTranslation();
  const [blocking, setBlocking] = useState(false);
  const { user } = useAppSelector((state) => state.auth);
  const userId = user?.id || '';
  const [loading, setLoading] = useState(false);
  const [analysisData, setAnalysisData] = useState<PatternAnalysisData | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [appliedTasks, setAppliedTasks] = useState<Set<string>>(new Set());

  const handleShareProfile = () => {
    if (!analysisData) return;
    const textToCopy = t('insightsPage.golden.shareText', {
      style: analysisData.workStyle,
      confidence: Math.round(analysisData.goldenHoursConfidence * 100),
    });

    navigator.clipboard
      .writeText(textToCopy)
      .then(() => {
        notify.success({
          title: t('insightsPage.golden.copiedTitle'),
          description: t('insightsPage.golden.copiedDesc'),
          duration: 4500,
        });
      })
      .catch((err) => {
        console.error('Failed to copy text: ', err);
        notify.error({
          title: i18n.t('errors.ui.copyFailed'),
          description: i18n.t('errors.ui.copyFailedDesc'),
          duration: 4000,
        });
      });
  };

  const [updateTaskMutation, { loading: isMutating }] =
    useMutation(UPDATE_TASK);

  const cacheKey = `${CACHE_KEY_PREFIX}${userId}`;

  // Load from cache on mount
  useEffect(() => {
    if (!userId) return;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const { data, timestamp } = JSON.parse(cached);
        if (Date.now() - timestamp < CACHE_EXPIRY_MS) {
          setAnalysisData(data);
        } else {
          localStorage.removeItem(cacheKey); // Expired
        }
      } catch (err) {
        console.error('Error reading cached patterns:', err);
      }
    }
  }, [userId, cacheKey]);

  const handleAnalyze = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const response = await fetchAIBehavioralPatterns();
      if (response.success && response.data) {
        setAnalysisData(response.data);
        // Save to cache
        localStorage.setItem(
          cacheKey,
          JSON.stringify({
            data: response.data,
            timestamp: Date.now(),
          }),
        );
        notify.success({
          title: t('insightsPage.golden.analyzedTitle'),
          description: t('insightsPage.golden.analyzedDesc'),
          duration: 4000,
        });
      } else {
        throw new Error('API Response was not successful');
      }
    } catch (err) {
      // A plan limit: the Pro plans open, or a toast says to come back tomorrow
      if (isPlanLimitError(err)) {
        if (offersPro(err.code)) {
          billingService.markLimitReached(err.limit);
          billingService.openUpgrade('limit');
        }
        return;
      }
      console.error('Error analyzing patterns:', err);
      notify.error({
        title: i18n.t('errors.ui.analysisFailed'),
        description: getFriendlyErrorMessage(
          err,
          i18n.t('errors.ui.analysisFailedDesc'),
        ),
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApplyAction = async (rec: {
    action?: {
      type: string;
      payload: {
        taskId: string;
        estimated_start_date: string;
        estimated_end_date: string;
      };
    } | null;
  }) => {
    if (!rec.action || rec.action.type !== 'RESCHEDULE_TASK') return;
    const { taskId, estimated_start_date, estimated_end_date } =
      rec.action.payload;
    try {
      await updateTaskMutation({
        variables: {
          updateTaskInput: {
            id: taskId,
            estimated_start_date,
            estimated_end_date,
          },
        },
      });
      setAppliedTasks((prev) => {
        const next = new Set(prev);
        next.add(taskId);
        return next;
      });
      notify.success({
        title: t('insightsPage.golden.appliedTitle'),
        description: t('insightsPage.golden.appliedDesc'),
        duration: 4000,
      });
    } catch (err) {
      console.error('Error applying recommendation action:', err);
      notify.error({
        title: i18n.t('errors.ui.applyChangeFailed'),
        description: getFriendlyErrorMessage(
          err,
          i18n.t('errors.ui.applyChangeFailedDesc'),
        ),
        duration: 4000,
      });
    }
  };

  const lang = i18n.language;
  const windowText =
    goldenWindowStart != null
      ? `${formatHour(goldenWindowStart, lang)} – ${formatHour(goldenWindowStart + 2, lang)}`
      : null;

  /** A two-hour focus block in the calendar, at the next golden window. */
  const handleBlock = async () => {
    if (goldenWindowStart == null || !userId || blocking) return;
    const start = new Date();
    start.setHours(goldenWindowStart, 0, 0, 0);
    const tomorrow = start.getTime() <= Date.now();
    if (tomorrow) start.setDate(start.getDate() + 1);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    setBlocking(true);
    try {
      await createTimeBlock({
        userId,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        blockType: 'Focus_Block',
        source: 'App',
        title: t('ui.insights.goldenTitle'),
      });
      notify.success({
        title: t('insightsPage.golden.blockedTitle'),
        description: t(
          tomorrow
            ? 'insightsPage.golden.blockedTomorrow'
            : 'insightsPage.golden.blockedToday',
          { time: windowText },
        ),
        duration: 4000,
      });
    } catch (err) {
      notify.error({
        title: t('insightsPage.golden.blockFailed'),
        description: getFriendlyErrorMessage(
          err,
          t('insightsPage.golden.blockFailedDesc'),
        ),
        duration: 4000,
      });
    } finally {
      setBlocking(false);
    }
  };

  return (
    <>
      <SectionCard
        eyebrow={t('insightsPage.golden.eyebrow')}
        title={t('ui.insights.goldenTitle')}
        help={t('insightsPage.golden.help')}
        aside={
          <Chip
            size="small"
            icon={<SparklesIcon sx={{ fontSize: '13px !important' }} />}
            label="Lumina"
            sx={{
              fontWeight: 600,
              fontSize: '11px',
              color: 'primary.main',
              bgcolor: 'rgba(0, 135, 103, 0.08)',
              '& .MuiChip-icon': { color: 'primary.main' },
            }}
          />
        }
      >
        {loading ? (
          <Box
            sx={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              py: 3,
            }}
          >
            <CircularProgress size={28} />
            <Typography
              variant="body2"
              color="text.secondary"
              textAlign="center"
            >
              {t('insightsPage.golden.analyzing')}
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Typography
              sx={{
                fontSize: '30px',
                fontWeight: 800,
                letterSpacing: '-0.02em',
                lineHeight: 1.1,
                color: windowText ? 'text.primary' : 'text.disabled',
              }}
            >
              {windowText ?? '—'}
            </Typography>
            <Typography
              sx={{
                fontSize: '13px',
                color: 'text.secondary',
                lineHeight: 1.5,
              }}
            >
              {goldenWindowShare != null ? (
                <Trans
                  i18nKey="insightsPage.golden.share"
                  values={{ share: goldenWindowShare }}
                  components={{
                    b: <Box component="b" sx={{ color: 'text.primary' }} />,
                  }}
                />
              ) : (
                t('insightsPage.golden.noData')
              )}
            </Typography>

            {analysisData ? (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: '12px',
                  border: 1,
                  borderColor: 'divider',
                  bgcolor: 'action.hover',
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    mb: 0.5,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: 'primary.main',
                    }}
                  >
                    ⚡ {analysisData.workStyle}
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={handleShareProfile}
                    aria-label={t('insightsPage.golden.share_profile')}
                    sx={{ p: 0.25, color: 'text.secondary' }}
                  >
                    <ShareIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </Box>
                <Typography
                  sx={{
                    fontSize: '12.5px',
                    lineHeight: 1.45,
                    color: 'text.primary',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {analysisData.behaviorSummary}
                </Typography>
                <Button
                  size="small"
                  onClick={() => setIsModalOpen(true)}
                  sx={{
                    mt: 0.5,
                    px: 0,
                    minWidth: 0,
                    fontSize: '12px',
                    fontWeight: 700,
                    textTransform: 'none',
                  }}
                >
                  {t('insightsPage.golden.seeDiagnosis')}
                </Button>
              </Box>
            ) : (
              <Typography
                sx={{
                  display: 'flex',
                  gap: 1,
                  fontSize: '12.5px',
                  color: 'text.secondary',
                  lineHeight: 1.45,
                }}
              >
                <Box component="span" sx={{ color: 'primary.main' }}>
                  ✦
                </Box>
                {t('insightsPage.golden.hint')}
              </Typography>
            )}
          </Box>
        )}

        <Box sx={{ display: 'flex', gap: 1, mt: 'auto', pt: 2 }}>
          <Button
            variant="outlined"
            onClick={handleAnalyze}
            disabled={loading}
            startIcon={<SparklesIcon sx={{ fontSize: 14 }} />}
            sx={{
              flex: 1,
              height: 36,
              borderRadius: '10px',
              textTransform: 'none',
              fontSize: '13px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {analysisData
              ? t('insightsPage.golden.reanalyze')
              : t('ui.insights.analyze')}
          </Button>
          <Button
            variant="contained"
            disableElevation
            onClick={handleBlock}
            disabled={goldenWindowStart == null || blocking}
            sx={{
              flex: 1,
              height: 36,
              borderRadius: '10px',
              textTransform: 'none',
              fontSize: '13px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {t('insightsPage.golden.block')}
          </Button>
        </Box>
      </SectionCard>

      {/* Deep-dive AI Advisor Modal */}
      {analysisData && (
        <Dialog
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          maxWidth="sm"
          fullWidth
          scroll="body"
          PaperProps={{
            sx: {
              borderRadius: '16px',
              p: 1,
            },
          }}
        >
          <DialogTitle
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontWeight: 700,
              fontSize: '1.1rem',
              pb: 1.5,
            }}
          >
            <Box display="flex" alignItems="center" gap={1}>
              <SparklesIcon sx={{ color: 'primary.main', fontSize: 20 }} />
              {t('insightsPage.diagnosis.title')}
            </Box>
            <IconButton size="small" onClick={() => setIsModalOpen(false)}>
              <CloseIcon sx={{ fontSize: 20 }} />
            </IconButton>
          </DialogTitle>
          <Divider />

          <DialogContent
            sx={{ display: 'flex', flexDirection: 'column', gap: 3.5, pt: 3 }}
          >
            {/* Work Style Details */}
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                mb={1}
                fontWeight="bold"
                letterSpacing="0.5px"
              >
                {t('insightsPage.diagnosis.workProfile')}
              </Typography>
              <Box display="flex" alignItems="center" gap={1.5} mb={2}>
                <Typography variant="h6" fontWeight={800} color="primary.main">
                  ⚡ {analysisData.workStyle}
                </Typography>
                <Chip
                  label={`Confianza: ${Math.round(analysisData.goldenHoursConfidence * 100)}%`}
                  size="small"
                  variant="outlined"
                  sx={{
                    borderRadius: '6px',
                    fontWeight: 600,
                    fontSize: '10px',
                  }}
                />
              </Box>

              <Typography
                variant="body2"
                color="text.primary"
                sx={{
                  lineHeight: 1.5,
                  p: 2,
                  bgcolor: (theme) =>
                    theme.palette.mode === 'dark'
                      ? 'rgba(255, 255, 255, 0.02)'
                      : 'rgba(0, 0, 0, 0.01)',
                  borderRadius: '12px',
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                {analysisData.behaviorSummary}
              </Typography>
            </Box>

            {/* Timeline Comparison Diagram */}
            {analysisData.timelines && (
              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  mb={2}
                  fontWeight="bold"
                  letterSpacing="0.5px"
                >
                  {t('insightsPage.diagnosis.routines')}
                </Typography>
                <Box
                  sx={{
                    p: 2.5,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: '12px',
                    bgcolor: (theme) =>
                      theme.palette.mode === 'dark'
                        ? 'rgba(255,255,255,0.01)'
                        : 'rgba(0,0,0,0.005)',
                  }}
                >
                  <Box sx={{ mb: 2.5 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        mb: 0.5,
                        fontWeight: 700,
                        color: 'text.secondary',
                      }}
                    >
                      {t('insightsPage.diagnosis.detected')}
                    </Typography>
                    <TimelineView blocks={analysisData.timelines.current} />
                  </Box>

                  <Box sx={{ mb: 1.5 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        mb: 0.5,
                        fontWeight: 700,
                        color: 'primary.main',
                      }}
                    >
                      {t('insightsPage.diagnosis.optimized')}
                    </Typography>
                    <TimelineView blocks={analysisData.timelines.recommended} />
                  </Box>

                  <HourMarkers />

                  <Box
                    display="flex"
                    gap={2}
                    justifyContent="center"
                    flexWrap="wrap"
                    sx={{
                      borderTop: '1px solid',
                      borderColor: 'divider',
                      pt: 2,
                    }}
                  >
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: '#475569',
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{ fontSize: '10px', fontWeight: 600 }}
                      >
                        {t('insightsPage.diagnosis.sleep')}
                      </Typography>
                    </Box>
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: '#8b5cf6',
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{ fontSize: '10px', fontWeight: 600 }}
                      >
                        {t('insightsPage.diagnosis.golden')}
                      </Typography>
                    </Box>
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: '#06b6d4',
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{ fontSize: '10px', fontWeight: 600 }}
                      >
                        {t('insightsPage.diagnosis.secondary')}
                      </Typography>
                    </Box>
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: '#f43f5e',
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{ fontSize: '10px', fontWeight: 600 }}
                      >
                        {t('insightsPage.diagnosis.leisure')}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            )}

            {/* Recommendations List */}
            {analysisData.recommendations &&
              analysisData.recommendations.length > 0 && (
                <Box display="flex" flexDirection="column" gap={1.5}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    mb={0.5}
                    fontWeight="bold"
                    letterSpacing="0.5px"
                  >
                    {t('insightsPage.diagnosis.recommendations')}
                  </Typography>
                  <Box display="flex" flexDirection="column" gap={1.5}>
                    {analysisData.recommendations.map((rec, index) => {
                      const isWarning = rec.type === 'warning';
                      const isSuccess = rec.type === 'success';
                      const iconColor = isWarning
                        ? 'warning.main'
                        : isSuccess
                          ? 'success.main'
                          : 'primary.main';

                      const bgColor = isWarning
                        ? (t: { palette: { mode: string } }) =>
                            t.palette.mode === 'dark'
                              ? 'rgba(239, 140, 0, 0.08)'
                              : 'rgba(239, 140, 0, 0.03)'
                        : isSuccess
                          ? (t: { palette: { mode: string } }) =>
                              t.palette.mode === 'dark'
                                ? 'rgba(16, 185, 129, 0.08)'
                                : 'rgba(16, 185, 129, 0.03)'
                          : (t: { palette: { mode: string } }) =>
                              t.palette.mode === 'dark'
                                ? 'rgba(0, 135, 103, 0.08)'
                                : 'rgba(0, 135, 103, 0.03)';

                      const borderColor = isWarning
                        ? 'rgba(239, 140, 0, 0.2)'
                        : isSuccess
                          ? 'rgba(16, 185, 129, 0.2)'
                          : 'rgba(0, 135, 103, 0.2)';

                      const isApplied =
                        rec.action &&
                        appliedTasks.has(rec.action.payload.taskId);

                      return (
                        <Box
                          key={index}
                          sx={{
                            p: 2,
                            bgcolor: bgColor,
                            borderRadius: '10px',
                            border: '1px solid',
                            borderColor: borderColor,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1.5,
                          }}
                        >
                          <Box display="flex" gap={1.5} alignItems="start">
                            <Box sx={{ mt: 0.25 }}>
                              {isWarning ? (
                                <WarningAmberIcon
                                  sx={{ color: iconColor, fontSize: 18 }}
                                />
                              ) : isSuccess ? (
                                <CheckCircleOutlineIcon
                                  sx={{ color: iconColor, fontSize: 18 }}
                                />
                              ) : (
                                <LightbulbIcon
                                  sx={{ color: iconColor, fontSize: 18 }}
                                />
                              )}
                            </Box>
                            <Box flex={1}>
                              <Typography
                                variant="subtitle2"
                                fontWeight={700}
                                sx={{ fontSize: '13px', mb: 0.25 }}
                              >
                                {rec.title}
                              </Typography>
                              <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ fontSize: '12px', lineHeight: 1.45 }}
                              >
                                {rec.description}
                              </Typography>
                            </Box>
                          </Box>

                          {rec.action &&
                            rec.action.type === 'RESCHEDULE_TASK' && (
                              <Box
                                display="flex"
                                justifyContent="flex-end"
                                sx={{ mt: 0.5 }}
                              >
                                <Button
                                  variant="outlined"
                                  size="small"
                                  onClick={() => handleApplyAction(rec)}
                                  disabled={isApplied || isMutating}
                                  startIcon={
                                    isApplied ? (
                                      <CheckCircleOutlineIcon />
                                    ) : (
                                      <SparklesIcon sx={{ fontSize: 11 }} />
                                    )
                                  }
                                  sx={{
                                    borderRadius: '8px',
                                    textTransform: 'none',
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    py: 0.25,
                                    px: 1.5,
                                    borderColor: isApplied
                                      ? 'success.main'
                                      : iconColor,
                                    color: isApplied
                                      ? 'success.main'
                                      : iconColor,
                                    '&:hover': {
                                      borderColor: isApplied
                                        ? 'success.main'
                                        : iconColor,
                                      bgcolor: `${iconColor}15`,
                                    },
                                  }}
                                >
                                  {isApplied
                                    ? t('insightsPage.diagnosis.applied')
                                    : rec.action.label}
                                </Button>
                              </Box>
                            )}
                        </Box>
                      );
                    })}
                  </Box>
                </Box>
              )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};
