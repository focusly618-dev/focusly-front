import { ListItemIcon, ListItemText, Tooltip } from '@mui/material';
import { RateReviewOutlined as FeedbackIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { feedbackPromptService } from '@/services/feedbackPromptService';
import { NavItem } from '../Sidebar.styles';

/** Opens the feedback form whenever the user wants. */
export const FeedbackButton = ({ isCollapsed }: { isCollapsed: boolean }) => {
  const { t } = useTranslation();
  const label = t('feedback.open');
  return (
    <Tooltip title={isCollapsed ? label : ''} placement="right">
      <NavItem
        onClick={feedbackPromptService.openManual}
        aria-label={label}
        sx={{
          mx: { xs: 0.75, lg: 1 },
          justifyContent: isCollapsed
            ? 'center'
            : { xs: 'center', lg: 'flex-start' },
        }}
      >
        <ListItemIcon
          sx={isCollapsed ? { minWidth: '0 !important' } : undefined}
        >
          <FeedbackIcon />
        </ListItemIcon>
        <ListItemText
          primary={label}
          slotProps={{
            primary: { noWrap: true, sx: { fontSize: '13px' } },
          }}
          sx={{ display: isCollapsed ? 'none' : { xs: 'none', lg: 'block' } }}
        />
      </NavItem>
    </Tooltip>
  );
};
