import type { ClaimDto } from '@claimflow/contracts';

import { formatDateTime } from '../lib/format';
import { DetailItem, DetailList, Section } from '../ui/section';

const none = '—';

/**
 * The facts the header does not carry: why the money was spent, who reviews
 * it, and when it moved. Read-only. Editing stays on the edit page for now.
 */
export function ClaimDetails({ claim }: { readonly claim: ClaimDto }) {
  return (
    <Section id="details" title="Details">
      <DetailList>
        <DetailItem label="Business purpose">
          <span style={{ whiteSpace: 'pre-wrap' }}>
            {claim.businessPurpose ?? none}
          </span>
        </DetailItem>
        <DetailItem label="Reviewer">
          {claim.assignedManager?.displayName ?? 'Assigned on submission'}
        </DetailItem>
        {claim.submittedAt !== undefined && (
          <DetailItem label="Submitted">
            {formatDateTime(claim.submittedAt)}
          </DetailItem>
        )}
        {claim.reviewedAt !== undefined && (
          <DetailItem label="Decided">
            {formatDateTime(claim.reviewedAt)}
          </DetailItem>
        )}
      </DetailList>
    </Section>
  );
}
