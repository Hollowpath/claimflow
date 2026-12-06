import {
  maxReceiptSizeBytes,
  receiptContentTypes,
  type ClaimDto,
} from '@claimflow/contracts';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MuiLink from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import type { SxProps, Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { useState, type ReactNode } from 'react';

import type { ApiError } from '../api/client';
import { api } from '../api/claimflow';
import {
  formatDateTime,
  formatFileSize,
  receiptTypeLabel,
} from '../lib/format';
import { toApiError } from '../lib/use-resource';
import { useSession } from '../session';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { FileButton } from '../ui/fields';
import { Section } from '../ui/section';
import { ErrorNotice } from './ui';

/**
 * View the receipt; the owner of a draft can also upload, replace, remove. In
 * Cognito mode the receipt is opened through the authenticated API, never a
 * plain link, because the protected endpoint needs the access token.
 */
export function ReceiptPanel({
  claim,
  onChange,
  onReload,
}: {
  readonly claim: ClaimDto;
  readonly onChange: (claim: ClaimDto) => void;
  readonly onReload: () => void;
}) {
  const { authMode } = useSession();
  const [busy, setBusy] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [removeError, setRemoveError] = useState<ApiError | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const { receipt } = claim;
  const editable = claim.permissions.canEdit;

  async function openReceipt() {
    setBusy(true);
    setError(null);
    try {
      await api.openReceipt(claim.claimId);
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setBusy(false);
    }
  }

  function chooseFile(file: File) {
    setLocalError(null);
    setStatus(null);
    if (!(receiptContentTypes as readonly string[]).includes(file.type)) {
      setLocalError('Choose a PDF, JPEG, or PNG file.');
      return;
    }
    if (file.size === 0 || file.size > maxReceiptSizeBytes) {
      setLocalError('Receipts must be between 1 byte and 10 MB.');
      return;
    }
    void attach(file);
  }

  async function attach(file: File) {
    const replacing = receipt !== undefined;
    setBusy(true);
    setError(null);
    try {
      onChange(await api.attachReceiptFile(claim.claimId, claim.version, file));
      setStatus(replacing ? 'Receipt replaced.' : 'Receipt attached.');
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setRemoveError(null);
    try {
      onChange(await api.removeReceipt(claim.claimId, claim.version));
      setConfirmingRemove(false);
      setStatus('Receipt removed.');
    } catch (caught) {
      setRemoveError(toApiError(caught));
    } finally {
      setBusy(false);
    }
  }

  function cancelRemove() {
    setConfirmingRemove(false);
    setRemoveError(null);
  }

  return (
    <Section id="receipt" title="Receipt">
      {receipt === undefined ? (
        <Typography sx={{ color: 'text.secondary' }}>
          No receipt attached.
        </Typography>
      ) : (
        <ReceiptTile
          fileLabel={receiptTypeLabel(receipt.contentType)}
          meta={`${formatFileSize(receipt.sizeBytes)} · added ${formatDateTime(receipt.attachedAt)}`}
          spaced={editable}
        >
          {authMode === 'cognito' ? (
            <MuiLink
              component="button"
              type="button"
              disabled={busy}
              onClick={() => void openReceipt()}
              sx={tileLinkSx}
            >
              {receipt.fileName}
            </MuiLink>
          ) : (
            <MuiLink
              href={api.receiptUrl(claim.claimId)}
              target="_blank"
              rel="noopener noreferrer"
              sx={tileLinkSx}
            >
              {receipt.fileName}
            </MuiLink>
          )}
        </ReceiptTile>
      )}

      {editable && (
        <Stack spacing={1.5} sx={{ mt: receipt === undefined ? 2 : 0 }}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: 'wrap', alignItems: 'center' }}
          >
            <FileButton
              label={
                receipt === undefined ? 'Upload receipt' : 'Replace receipt'
              }
              accept={receiptContentTypes.join(',')}
              disabled={busy}
              onFile={chooseFile}
            />
            {receipt !== undefined && (
              <Button
                color="error"
                disabled={busy}
                onClick={() => setConfirmingRemove(true)}
              >
                Remove
              </Button>
            )}
          </Stack>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            PDF, JPEG, or PNG up to 10 MB.
          </Typography>
        </Stack>
      )}

      {busy && !confirmingRemove && (
        <Typography role="status" sx={{ mt: 1.5 }}>
          Working…
        </Typography>
      )}
      {status !== null && !busy && (
        <Typography role="status" sx={{ mt: 1.5 }}>
          {status}
        </Typography>
      )}
      {localError !== null && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {localError}
        </Alert>
      )}
      {error !== null && (
        <Stack sx={{ mt: 1.5 }}>
          <ErrorNotice error={error} onReload={onReload} />
        </Stack>
      )}

      {receipt !== undefined && (
        <ConfirmDialog
          open={confirmingRemove}
          title="Remove this receipt?"
          description={`${receipt.fileName} will be removed from this draft. You can attach another receipt afterwards.`}
          confirmLabel="Remove receipt"
          busyLabel="Removing…"
          destructive
          busy={busy}
          error={removeError}
          onReload={() => {
            cancelRemove();
            onReload();
          }}
          onConfirm={() => void remove()}
          onCancel={cancelRemove}
        />
      )}
    </Section>
  );
}

/**
 * The link that opens the receipt, stretched over its whole tile so the tile
 * is one large target and one tab stop. The accessible name stays the file
 * name; the keyboard focus ring is drawn around the tile.
 */
const tileLinkSx: SxProps<Theme> = {
  display: 'block',
  alignSelf: 'flex-start',
  textAlign: 'left',
  fontSize: '1rem',
  fontWeight: 600,
  overflowWrap: 'anywhere',
  outline: 'none',
  '&::after': {
    content: '""',
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
  },
  '&:focus-visible::after': {
    outline: '3px solid',
    outlineColor: 'primary.main',
    outlineOffset: 2,
  },
};

/**
 * The receipt as evidence: a file-type badge, the file name as the opening
 * action, its size and date, and a visible "Open receipt" cue.
 */
function ReceiptTile({
  fileLabel,
  meta,
  children,
  spaced,
}: {
  readonly fileLabel: string;
  readonly meta: string;
  readonly children: ReactNode;
  /** Leaves room for the upload controls beneath. */
  readonly spaced: boolean;
}) {
  return (
    <Box
      sx={{
        position: 'relative',
        display: 'flex',
        gap: 2,
        alignItems: 'center',
        p: 2,
        bgcolor: 'background.inset',
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        '&:hover': { borderColor: 'primary.main' },
        mb: spaced ? 2 : 0,
      }}
    >
      <Box
        aria-hidden
        sx={{
          flexShrink: 0,
          width: 48,
          height: 60,
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderTop: 4,
          borderTopColor: 'primary.main',
          borderRadius: 1,
          fontSize: '0.75rem',
          fontWeight: 700,
          letterSpacing: '0.04em',
          color: 'primary.main',
        }}
      >
        {fileLabel}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        {children}
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {meta}
        </Typography>
        <Typography
          aria-hidden
          variant="body2"
          sx={{ color: 'primary.main', fontWeight: 600, mt: 0.5 }}
        >
          Open receipt ↗
        </Typography>
      </Box>
    </Box>
  );
}
