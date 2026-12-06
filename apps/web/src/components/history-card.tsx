import type { ClaimDto, ClaimHistoryEntryDto } from '@claimflow/contracts';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { api } from '../api/claimflow';
import { formatDateTime, historyLabels, statusLabels } from '../lib/format';
import { useResource } from '../lib/use-resource';
import { Section } from '../ui/section';
import { ErrorNotice, Loading } from './ui';

/**
 * The claim's immutable audit trail, oldest first. It reloads whenever the
 * claim's version changes, so an action taken on the page appears at once.
 */
export function useClaimHistory(claimId: string, version: number) {
  return useResource(
    async (signal) => {
      const entries: ClaimHistoryEntryDto[] = [];
      let cursor: string | undefined;
      do {
        const page = await api.getHistory(claimId, cursor, signal);
        entries.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor !== undefined);
      return entries;
    },
    [claimId, version],
  );
}

export type ClaimHistory = ReturnType<typeof useClaimHistory>;

/** The actions that settle a claim: they carry the reviewer's reasoning. */
const decisionActions: ReadonlySet<ClaimHistoryEntryDto['action']> = new Set([
  'APPROVE',
  'REJECT',
]);

/**
 * The history as a compact event list, oldest first: each item is one accepted
 * change with its action, who and when, the status it moved to, and any
 * comment. Decisions stand out, and comments wrap inside the item, so the
 * list never scrolls sideways.
 */
export function HistoryCard({ history }: { readonly history: ClaimHistory }) {
  return (
    <Section id="history" title="History">
      {history.state === 'loading' && <Loading label="Loading history…" />}
      {history.state === 'error' && (
        <ErrorNotice error={history.error} onReload={history.reload} />
      )}
      {history.state === 'ready' &&
        (history.data.length === 0 ? (
          <Typography sx={{ color: 'text.secondary' }}>
            No history has been recorded yet.
          </Typography>
        ) : (
          <Box
            component="ol"
            role="list"
            aria-label="Claim history"
            sx={{ listStyle: 'none', m: 0, p: 0 }}
          >
            {history.data.map((entry, index) => (
              <HistoryEvent
                key={entry.version}
                entry={entry}
                last={index === history.data.length - 1}
              />
            ))}
          </Box>
        ))}
    </Section>
  );
}

function HistoryEvent({
  entry,
  last,
}: {
  readonly entry: ClaimHistoryEntryDto;
  readonly last: boolean;
}) {
  const decision = decisionActions.has(entry.action);
  const transition =
    entry.fromStatus !== undefined && entry.fromStatus !== entry.toStatus
      ? `${statusLabels[entry.fromStatus]} → ${statusLabels[entry.toStatus]}`
      : undefined;
  return (
    <Box
      component="li"
      sx={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '16px minmax(0, 1fr)',
        columnGap: 1.5,
        pb: last ? 0 : 2,
        // The thread joining one event to the next.
        '&::before': last
          ? undefined
          : {
              content: '""',
              position: 'absolute',
              left: 7,
              top: 14,
              bottom: -2,
              width: 2,
              bgcolor: 'divider',
            },
      }}
    >
      <Box
        aria-hidden
        sx={{
          mt: '5px',
          width: 16,
          height: 16,
          boxSizing: 'border-box',
          borderRadius: '50%',
          border: 2,
          borderColor: decision ? 'primary.main' : 'text.secondary',
          bgcolor: decision ? 'primary.main' : 'background.paper',
          zIndex: 1,
        }}
      />
      <Box sx={{ minWidth: 0 }}>
        <Stack
          direction="row"
          useFlexGap
          sx={{
            flexWrap: 'wrap',
            columnGap: 1.5,
            rowGap: 0.25,
            alignItems: 'baseline',
            justifyContent: 'space-between',
          }}
        >
          <Typography
            component="span"
            sx={{ fontWeight: decision ? 700 : 600 }}
          >
            {historyLabels[entry.action]}
          </Typography>
          <Typography
            component="time"
            dateTime={entry.occurredAt}
            variant="body2"
            sx={{
              color: 'text.secondary',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatDateTime(entry.occurredAt)}
          </Typography>
        </Stack>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {entry.actor.displayName}
          {transition === undefined ? null : ' · '}
          {transition === undefined ? null : (
            <Box
              component="span"
              sx={{ color: 'text.primary', whiteSpace: 'nowrap' }}
            >
              {transition}
            </Box>
          )}
        </Typography>
        {entry.comment === undefined ? null : (
          <Typography
            component="blockquote"
            sx={{
              m: 0,
              mt: 1,
              px: 1.5,
              py: 1,
              bgcolor: decision ? 'background.inset' : undefined,
              borderLeft: 3,
              borderLeftColor: decision ? 'primary.main' : 'divider',
              borderRadius: '0 8px 8px 0',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              fontSize: decision ? '1rem' : '0.9375rem',
            }}
          >
            {entry.comment}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/**
 * Why a rejected claim was rejected, taken from the latest rejection in its
 * history. A polite status message, not an alert: it is context, not an error
 * of the page.
 */
export function RejectionNotice({
  claim,
  history,
}: {
  readonly claim: Pick<ClaimDto, 'status'>;
  readonly history: ClaimHistory;
}) {
  if (claim.status !== 'REJECTED' || history.state !== 'ready') {
    return null;
  }
  const rejection = [...history.data]
    .reverse()
    .find((entry) => entry.action === 'REJECT');
  if (rejection === undefined) {
    return null;
  }
  return (
    <Alert severity="error" variant="outlined" role="status">
      <strong>Rejected by {rejection.actor.displayName}</strong>
      {rejection.comment === undefined ? null : `: ${rejection.comment}`}
    </Alert>
  );
}
