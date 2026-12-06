import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  CircularProgress,
  Popover,
  TextField,
  Typography,
} from '@mui/material';
import { getFriendlyErrorMessage } from '@/utils';
import type { RoadmapDates, RoadmapItem } from './roadmap.types';
import { toDayKey } from './roadmap.utils';

interface RoadmapDatesPopoverProps {
  item: RoadmapItem;
  anchorEl: HTMLElement;
  onClose: () => void;
  onOpenTask: (id: string) => void;
  onSave: (id: string, changes: Partial<RoadmapDates>) => Promise<void>;
}

const dateFieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: '10px', fontSize: '13px' },
} as const;

/** A task's start and due days, changed right from the roadmap. */
export const RoadmapDatesPopover = ({
  item,
  anchorEl,
  onClose,
  onOpenTask,
  onSave,
}: RoadmapDatesPopoverProps) => {
  const { t } = useTranslation();
  const initialStart = item.start ? toDayKey(item.start) : '';
  const initialDue = item.due ? toDayKey(item.due) : '';
  const [start, setStart] = useState(initialStart);
  const [due, setDue] = useState(initialDue);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // "YYYY-MM-DD" compares as dates
  const invalid = Boolean(start && due && start > due);
  const changed = start !== initialStart || due !== initialDue;

  const save = async () => {
    if (invalid || !changed || saving) return;
    const changes: Partial<RoadmapDates> = {};
    if (start !== initialStart) changes.start = start || null;
    if (due !== initialDue) changes.due = due || null;
    setSaving(true);
    setError(null);
    try {
      await onSave(item.id, changes);
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, t('roadmap.dates.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover
      open
      anchorEl={anchorEl}
      onClose={saving ? undefined : onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      PaperProps={{
        sx: {
          mt: 0.75,
          width: 300,
          p: 2,
          borderRadius: '14px',
          border: '1px solid',
          borderColor: 'divider',
          backgroundImage: 'none',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.16)',
        },
      }}
    >
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
      >
        <Typography
          sx={{ fontSize: '14px', fontWeight: 700, color: 'text.primary' }}
          noWrap
          title={item.title}
        >
          {item.title}
        </Typography>

        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
          <TextField
            type="date"
            size="small"
            label={t('roadmap.dates.start')}
            value={start}
            onChange={(e) => setStart(e.target.value)}
            disabled={saving}
            InputLabelProps={{ shrink: true }}
            sx={dateFieldSx}
          />
          <TextField
            type="date"
            size="small"
            label={t('roadmap.dates.due')}
            value={due}
            onChange={(e) => setDue(e.target.value)}
            disabled={saving}
            InputLabelProps={{ shrink: true }}
            sx={dateFieldSx}
          />
        </Box>

        {(invalid || error) && (
          <Typography sx={{ fontSize: '12px', color: 'error.main' }}>
            {invalid ? t('roadmap.dates.invalid') : error}
          </Typography>
        )}

        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Button
            size="small"
            onClick={() => {
              onClose();
              onOpenTask(item.id);
            }}
            disabled={saving}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              color: 'text.secondary',
              px: 1,
            }}
          >
            {t('roadmap.dates.open')}
          </Button>
          <Button
            type="submit"
            size="small"
            variant="contained"
            disableElevation
            disabled={invalid || !changed || saving}
            startIcon={
              saving ? <CircularProgress size={12} color="inherit" /> : null
            }
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px' }}
          >
            {t('roadmap.dates.save')}
          </Button>
        </Box>
      </Box>
    </Popover>
  );
};
