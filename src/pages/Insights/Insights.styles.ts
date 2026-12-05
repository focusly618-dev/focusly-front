import { Box, styled } from '@mui/material';
import { surfaceColor } from '@/context';

export const PageContainer = styled(Box)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  padding: '28px 32px 32px',
  height: '100%',
  overflowY: 'auto',
  backgroundColor: surfaceColor(theme, '#111215', '#111215', '#fafbfd'),
  color: theme.palette.text.primary,
  [theme.breakpoints.down('sm')]: {
    padding: '20px 16px 24px',
  },
}));
