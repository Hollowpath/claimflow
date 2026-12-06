import type { ClaimDto } from '@claimflow/contracts';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

import { formatDate, nextStepText } from '../lib/format';
import { formatMoney } from '../lib/money';
import { StatusChip } from '../ui/status-chip';

const none = '—';

/**
 * What a reviewer needs first: merchant, amount, and status, then who is
 * asking and for what. These facts live only here; the Details section below
 * holds the rest, so nothing is shown twice. The merchant is the page's
 * level-one heading.
 */
export function ClaimHeader({
  claim,
  actions,
}: {
  readonly claim: ClaimDto;
  /** Page-level actions, such as "Edit draft". */
  readonly actions?: ReactNode;
}) {
  return (
    <Box
      role="group"
      aria-label="Claim summary"
      sx={{
        mb: 2,
        p: { xs: 2, sm: 3 },
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 1.5, sm: 3 }}
        useFlexGap
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'flex-start' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack
            direction="row"
            spacing={1.5}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Typography
              variant="h5"
              component="h1"
              sx={{ overflowWrap: 'anywhere', fontSize: '1.5rem' }}
            >
              {claim.merchant ?? 'Untitled claim'}
            </Typography>
            <StatusChip status={claim.status} />
          </Stack>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            {nextStepText(claim)}
          </Typography>
        </Box>
        <Stack
          spacing={1.5}
          useFlexGap
          sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}
        >
          <Typography
            component="p"
            sx={{
              m: 0,
              fontSize: { xs: '2rem', sm: '2.25rem' },
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              color: claim.amount === undefined ? 'text.secondary' : undefined,
            }}
          >
            {claim.amount === undefined
              ? none
              : formatMoney(claim.amount.amountMinor, claim.amount.currency)}
          </Typography>
          {actions}
        </Stack>
      </Stack>

      <Box
        component="dl"
        sx={{
          m: 0,
          mt: 2,
          pt: 2,
          borderTop: 1,
          borderColor: 'divider',
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(3, minmax(0, 1fr))',
          },
          gap: { xs: 1.5, sm: 3 },
        }}
      >
        <Fact label="Employee">{claim.employee.displayName}</Fact>
        <Fact label="Category">{claim.categoryName ?? none}</Fact>
        <Fact label="Expense date">
          {claim.expenseDate === undefined
            ? none
            : formatDate(claim.expenseDate)}
        </Fact>
      </Box>
    </Box>
  );
}

function Fact({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        component="dt"
        variant="body2"
        sx={{ color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        sx={{ m: 0, fontWeight: 500, overflowWrap: 'anywhere' }}
      >
        {children}
      </Typography>
    </Box>
  );
}
