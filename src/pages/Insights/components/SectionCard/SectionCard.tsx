import React from 'react';
import { Box, Card, Tooltip, Typography } from '@mui/material';
import { InfoOutlined as InfoIcon } from '@mui/icons-material';

export interface SectionCardProps {
  /** The question the card answers, e.g. "¿Cuándo rindes más?" */
  eyebrow: string;
  title: string;
  subtitle?: string;
  help?: string;
  /** Top right: a legend, a chip or a button */
  aside?: React.ReactNode;
  children: React.ReactNode;
}

/** The card every Statistics section sits in, so all of them line up. */
export const SectionCard: React.FC<SectionCardProps> = ({
  eyebrow,
  title,
  subtitle,
  help,
  aside,
  children,
}) => (
  <Card
    elevation={0}
    sx={{
      height: '100%',
      p: { xs: 2, sm: 2.75 },
      borderRadius: '16px',
      border: 1,
      borderColor: 'divider',
      bgcolor: 'background.paper',
      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    }}
  >
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 2,
        mb: 2,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{
            fontSize: '10.5px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'primary.main',
            mb: 0.5,
          }}
        >
          {eyebrow}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Typography
            component="h3"
            sx={{ fontSize: '17px', fontWeight: 700, color: 'text.primary' }}
          >
            {title}
          </Typography>
          {help && (
            <Tooltip title={help} arrow>
              <InfoIcon
                sx={{ fontSize: 14, cursor: 'help', color: 'text.disabled' }}
              />
            </Tooltip>
          )}
        </Box>
        {subtitle && (
          <Typography
            sx={{ fontSize: '12.5px', mt: 0.25, color: 'text.secondary' }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      {aside}
    </Box>
    {children}
  </Card>
);
