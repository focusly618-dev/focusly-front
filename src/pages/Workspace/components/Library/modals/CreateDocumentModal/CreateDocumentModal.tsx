import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  IconButton,
  MenuItem,
  Popover,
  Select,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  CloseRounded as CloseIcon,
  DoNotDisturbAltRounded as NoCoverIcon,
} from '@mui/icons-material';
import type { Theme as EmojiPickerTheme } from 'emoji-picker-react';
import { colorPalette, getFriendlyErrorMessage } from '@/utils';
import { EMPTY_DOCUMENT } from '@/utils/documentContent';
import { WorkspaceCardItem } from '../../components/WorkspaceCardItem';
import type { WorkspaceTypes } from '../../../../workspace.types';
import { QUICK_COVERS, QUICK_EMOJIS } from './CreateDocumentModal.constants';
import type { CreateDocumentModalProps } from './CreateDocumentModal.types';

// The full picker is only needed when "More icons" is opened.
const EmojiPicker = lazy(() => import('emoji-picker-react'));

const DEFAULT_EMOJI = '📄';
const NO_PROJECT = '';

const labelSx = {
  fontSize: '12.5px',
  fontWeight: 600,
  color: 'text.secondary',
} as const;

const tileSx = {
  height: 38,
  minWidth: 0,
  p: 0,
  borderRadius: '10px',
  border: '1px solid',
  borderColor: 'divider',
  bgcolor: 'background.paper',
} as const;

const selectedTileSx = {
  borderColor: 'primary.main',
  bgcolor: 'rgba(0, 135, 103, 0.10)',
} as const;

const gridSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(9, minmax(0, 1fr))',
  gap: '6px',
} as const;

const coverOf = (id: string) =>
  colorPalette.find((c) => c.color === id) ?? null;

/** Names a new document and gives it an icon and a cover before it opens. */
export const CreateDocumentModal = ({
  open,
  onClose,
  onCreate,
  projects,
  defaultGroupId,
}: CreateDocumentModalProps) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState<string>(DEFAULT_EMOJI);
  const [cover, setCover] = useState<string>('none');
  const [groupId, setGroupId] = useState(defaultGroupId ?? NO_PROJECT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null);

  // Each opening starts afresh, in the project open in the library
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setTitle('');
      setEmoji(DEFAULT_EMOJI);
      setCover('none');
      setGroupId(defaultGroupId ?? NO_PROJECT);
      setSaving(false);
      setError(null);
    }
  }

  const selectedCoverSx = {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: '2px',
  };

  const trimmed = title.trim();
  const canCreate = trimmed.length > 0 && !saving;
  const project = projects.find((p) => p.id === groupId);

  const preview = useMemo(
    () =>
      ({
        id: 'new-document-preview',
        userId: '',
        title: trimmed,
        content: EMPTY_DOCUMENT,
        saveStatus: true,
        emoji: emoji || undefined,
        background_color: cover === 'none' ? undefined : cover,
        groupId: groupId || undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }) satisfies WorkspaceTypes,
    [trimmed, emoji, cover, groupId],
  );

  const close = () => {
    if (!saving) onClose();
  };

  const submit = async () => {
    if (!canCreate) return;
    setSaving(true);
    setError(null);
    try {
      await onCreate({
        title: trimmed,
        emoji: emoji || undefined,
        background_color: cover === 'none' ? undefined : cover,
        groupId: groupId || undefined,
      });
    } catch (err) {
      setError(getFriendlyErrorMessage(err, t('createDocumentModal.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth={false}
      aria-labelledby="create-document-title"
      PaperProps={{
        sx: {
          width: 820,
          maxWidth: 'calc(100vw - 32px)',
          borderRadius: '20px',
          backgroundImage: 'none',
          overflow: 'hidden',
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          px: 3.5,
          pt: 2.75,
          pb: 2.25,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Box>
          <Typography
            id="create-document-title"
            component="h2"
            sx={{ fontSize: '19px', fontWeight: 700, color: 'text.primary' }}
          >
            {t('createDocumentModal.title')}
          </Typography>
          <Typography
            sx={{ fontSize: '13px', color: 'text.secondary', mt: 0.5 }}
          >
            {t('createDocumentModal.subtitle')}
          </Typography>
        </Box>
        <IconButton
          onClick={close}
          disabled={saving}
          aria-label={t('common.close')}
          sx={{ color: 'text.secondary' }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 300px' },
          }}
        >
          {/* Name, icon and cover */}
          <Box
            sx={{
              px: 3.5,
              py: 2.75,
              display: 'flex',
              flexDirection: 'column',
              gap: 2.5,
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              <Typography
                component="label"
                htmlFor="create-document-name"
                sx={labelSx}
              >
                {t('createDocumentModal.nameLabel')}
              </Typography>
              <TextField
                id="create-document-name"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('createDocumentModal.namePlaceholder')}
                autoFocus
                fullWidth
                size="small"
                disabled={saving}
                inputProps={{ maxLength: 200 }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '10px',
                    fontSize: '14px',
                    height: 42,
                  },
                }}
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <Typography sx={labelSx}>
                  {t('createDocumentModal.icon')}
                </Typography>
                <Button
                  size="small"
                  onClick={() => setEmoji('')}
                  disabled={!emoji || saving}
                  sx={{
                    minWidth: 0,
                    p: 0,
                    fontSize: '12px',
                    textTransform: 'none',
                    color: 'text.secondary',
                  }}
                >
                  {t('createDocumentModal.removeIcon')}
                </Button>
              </Box>
              <Box sx={gridSx}>
                {QUICK_EMOJIS.map((value) => (
                  <Button
                    key={value}
                    onClick={() => setEmoji(value)}
                    disabled={saving}
                    aria-pressed={emoji === value}
                    aria-label={t('createDocumentModal.iconOption', {
                      emoji: value,
                    })}
                    sx={{
                      ...tileSx,
                      ...(emoji === value ? selectedTileSx : {}),
                      fontSize: '18px',
                    }}
                  >
                    {value}
                  </Button>
                ))}
                <Button
                  onClick={(e) => setPickerAnchor(e.currentTarget)}
                  disabled={saving}
                  sx={{
                    ...tileSx,
                    gridColumn: 'span 6',
                    borderStyle: 'dashed',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    textTransform: 'none',
                    color: 'text.secondary',
                    // A picked icon that isn't among the quick ones
                    ...(emoji && !QUICK_EMOJIS.includes(emoji as never)
                      ? { ...selectedTileSx, borderStyle: 'solid', gap: 1 }
                      : {}),
                  }}
                >
                  {emoji && !QUICK_EMOJIS.includes(emoji as never) && (
                    <Box component="span" sx={{ fontSize: '18px' }}>
                      {emoji}
                    </Box>
                  )}
                  {t('createDocumentModal.moreIcons')}
                </Button>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography sx={labelSx}>
                {t('createDocumentModal.cover')}
              </Typography>
              <Box sx={gridSx}>
                <Button
                  onClick={() => setCover('none')}
                  disabled={saving}
                  aria-pressed={cover === 'none'}
                  aria-label={t('createDocumentModal.noCover')}
                  title={t('createDocumentModal.noCover')}
                  sx={{
                    ...tileSx,
                    height: 30,
                    borderRadius: '8px',
                    color: 'text.disabled',
                    ...(cover === 'none' ? selectedCoverSx : {}),
                  }}
                >
                  <NoCoverIcon sx={{ fontSize: 16 }} />
                </Button>
                {QUICK_COVERS.map((id) => {
                  const entry = coverOf(id);
                  if (!entry) return null;
                  return (
                    <Button
                      key={id}
                      onClick={() => setCover(id)}
                      disabled={saving}
                      aria-pressed={cover === id}
                      aria-label={entry.label}
                      title={entry.label}
                      sx={{
                        ...tileSx,
                        height: 30,
                        borderRadius: '8px',
                        background: entry.gradient,
                        '&:hover': { background: entry.gradient, opacity: 0.9 },
                        ...(cover === id ? selectedCoverSx : {}),
                      }}
                    />
                  );
                })}
              </Box>
            </Box>
          </Box>

          {/* Preview and project */}
          <Box
            sx={{
              px: 2.75,
              py: 2.75,
              display: 'flex',
              flexDirection: 'column',
              gap: 2.25,
              bgcolor: 'action.hover',
              borderLeft: { md: 1 },
              borderTop: { xs: 1, md: 0 },
              borderColor: { xs: 'divider', md: 'divider' },
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography
                sx={{
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: 'text.secondary',
                }}
              >
                {t('createDocumentModal.preview')}
              </Typography>
              {/* The card as the gallery will show it: to look at only */}
              <Box inert sx={{ pointerEvents: 'none' }}>
                <WorkspaceCardItem
                  workspace={preview}
                  onSelect={() => {}}
                  onMenuOpen={() => {}}
                  onUnlinkTask={() => {}}
                  groupName={project?.name}
                  groupColor={project?.color}
                  compact
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              <Typography
                component="label"
                id="create-document-project-label"
                sx={labelSx}
              >
                {t('createDocumentModal.project')}
              </Typography>
              <Select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                disabled={saving}
                size="small"
                displayEmpty
                labelId="create-document-project-label"
                sx={{
                  borderRadius: '10px',
                  fontSize: '13px',
                  bgcolor: 'background.paper',
                }}
                renderValue={(value) => {
                  const chosen = projects.find((p) => p.id === value);
                  return (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {chosen && (
                        <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '3px',
                            bgcolor: chosen.color || 'primary.main',
                          }}
                        />
                      )}
                      {chosen?.name ?? t('createDocumentModal.noProject')}
                    </Box>
                  );
                }}
              >
                <MenuItem value={NO_PROJECT} sx={{ fontSize: '13px' }}>
                  {t('createDocumentModal.noProject')}
                </MenuItem>
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id} sx={{ fontSize: '13px' }}>
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '3px',
                        bgcolor: p.color || 'primary.main',
                        mr: 1,
                      }}
                    />
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </Box>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mx: 3.5, mb: 1.5 }}>
            {error}
          </Alert>
        )}

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            px: 3.5,
            py: 1.75,
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          <Typography
            sx={{
              fontSize: '12px',
              color: 'text.secondary',
              display: { xs: 'none', sm: 'block' },
            }}
          >
            {t('createDocumentModal.hint')}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.25, ml: 'auto' }}>
            <Button
              onClick={close}
              disabled={saving}
              variant="outlined"
              sx={{
                height: 40,
                px: 2.25,
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 600,
                color: 'text.primary',
                borderColor: 'divider',
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="contained"
              disableElevation
              disabled={!canCreate}
              startIcon={
                saving ? <CircularProgress size={14} color="inherit" /> : null
              }
              sx={{
                height: 40,
                px: 2.25,
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 600,
              }}
            >
              {t('createDocumentModal.create')}
            </Button>
          </Box>
        </Box>
      </Box>

      <Popover
        open={Boolean(pickerAnchor)}
        anchorEl={pickerAnchor}
        onClose={() => setPickerAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        PaperProps={{ sx: { borderRadius: '16px', overflow: 'hidden' } }}
      >
        <Suspense
          fallback={
            <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress size={20} />
            </Box>
          }
        >
          <EmojiPicker
            onEmojiClick={(data) => {
              setEmoji(data.emoji);
              setPickerAnchor(null);
            }}
            theme={
              (theme.palette.mode === 'dark'
                ? 'dark'
                : 'light') as unknown as EmojiPickerTheme
            }
            lazyLoadEmojis
          />
        </Suspense>
      </Popover>
    </Dialog>
  );
};
