import React from 'react';
import { Box, Card, Skeleton } from '@mui/material';

const cardSx = {
  p: 2.75,
  borderRadius: '16px',
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  boxShadow: 'none',
} as const;

const rowSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(0, 1fr)' },
  gap: 2,
} as const;

/** A card with the eyebrow, title and a block of `height` for its content. */
const SectionSkeleton = ({ height }: { height: number }) => (
  <Card elevation={0} sx={cardSx}>
    <Skeleton variant="text" width={110} height={14} />
    <Skeleton variant="text" width={180} height={26} />
    <Skeleton
      variant="rounded"
      height={height}
      sx={{ mt: 2, borderRadius: '12px' }}
    />
  </Card>
);

/** The Statistics content while its first numbers load: same layout, empty.
 * The page's real header stays above it, with its buttons disabled. */
export const InsightsSkeleton: React.FC = () => (
  <Box aria-busy sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, 1fr)',
          lg: 'repeat(4, 1fr)',
        },
        gap: 2,
      }}
    >
      {[0, 1, 2, 3].map((i) => (
        <Card key={i} elevation={0} sx={{ ...cardSx, p: 2.25 }}>
          <Skeleton variant="text" width="55%" height={16} />
          <Skeleton variant="text" width="45%" height={40} />
          <Skeleton variant="text" width="70%" height={16} />
        </Card>
      ))}
    </Box>

    <Box sx={rowSx}>
      <SectionSkeleton height={240} />
      <SectionSkeleton height={240} />
    </Box>
    <Box sx={rowSx}>
      <SectionSkeleton height={250} />
      <SectionSkeleton height={250} />
    </Box>
  </Box>
);
