import { createHash } from 'node:crypto';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type {
  Claim,
  ClaimHistoryEntry,
  UploadedReceipt,
} from '@claimflow/domain';

import {
  emptyState,
  isMissingFile,
  type DatabaseState,
} from './json-database.js';
import { LocalReceiptStorage } from './local-receipt-storage.js';
import { seedState } from './seed.js';

/** Marks a directory as one the demo may wipe and recreate. */
export const demoMarkerFile = '.claimflow-demo';

export const demoClaimIds = {
  submitted: 'demo-claim-travel',
  rejected: 'demo-claim-meals',
  paid: 'demo-claim-equipment',
} as const;

export interface DemoData {
  readonly state: DatabaseState;
  readonly receipts: readonly {
    readonly metadata: UploadedReceipt;
    readonly content: Uint8Array;
  }[];
}

/** A one-page PDF with fictional receipt text; offsets are computed exactly. */
function receiptPdf(lines: readonly string[]): Uint8Array {
  const text = lines
    .map((line, index) => {
      const escaped = line.replace(/[\\()]/g, '\\$&');
      return `${index === 0 ? '' : '0 -22 Td\n'}(${escaped}) Tj`;
    })
    .join('\n');
  const stream = `BT\n/F1 16 Tf\n60 740 Td\n${text}\nET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 800] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, 'latin1'));
}

function receipt(
  receiptId: string,
  claimId: string,
  fileName: string,
  uploadedAt: string,
  lines: readonly string[],
) {
  const content = receiptPdf(lines);
  const metadata: UploadedReceipt = {
    receiptId,
    ownerId: 'u-aisha',
    fileName,
    contentType: 'application/pdf',
    sizeBytes: content.byteLength,
    checksumSha256: createHash('sha256').update(content).digest('hex'),
    uploadedAt,
    attachedClaimId: claimId,
  };
  return { metadata, content };
}

/**
 * The portfolio demo scenario, all fictional: one submitted claim waiting for
 * Ben Tan, one rejected with an actionable comment, and one paid.
 */
export function demoData(): DemoData {
  const travel = receipt(
    'demo-receipt-travel',
    demoClaimIds.submitted,
    'harbour-rail-tickets.pdf',
    '2026-11-24T09:12:00.000Z',
    [
      'HARBOUR RAIL (FICTIONAL SAMPLE)',
      'Return tickets, Kuala Lumpur - Penang',
      'Date: 2026-11-20',
      'Total: MYR 450.00',
    ],
  );
  const meals = receipt(
    'demo-receipt-meals',
    demoClaimIds.rejected,
    'client-dinner-partial.pdf',
    '2026-11-12T08:30:00.000Z',
    [
      'LANTERN KITCHEN (FICTIONAL SAMPLE)',
      'Client dinner - bottom of page cut off',
      'Date: 2026-11-10',
    ],
  );
  const equipment = receipt(
    'demo-receipt-equipment',
    demoClaimIds.paid,
    'monitor-invoice.pdf',
    '2026-10-06T03:00:00.000Z',
    [
      'NORTHGATE OFFICE SUPPLY (FICTIONAL SAMPLE)',
      '27 inch monitor',
      'Date: 2026-10-05',
      'Total: MYR 1,200.00',
    ],
  );

  const attached = (r: typeof travel) => ({
    receiptId: r.metadata.receiptId,
    fileName: r.metadata.fileName,
    contentType: r.metadata.contentType,
    sizeBytes: r.metadata.sizeBytes,
    checksumSha256: r.metadata.checksumSha256,
    attachedAt: r.metadata.uploadedAt,
  });

  const claims: Claim[] = [
    {
      claimId: demoClaimIds.submitted,
      employeeId: 'u-aisha',
      assignedManagerId: 'u-ben',
      categoryId: 'travel',
      amount: { amountMinor: 45_000, currency: 'MYR' },
      expenseDate: '2026-11-20',
      merchant: 'Harbour Rail',
      businessPurpose: 'Return train to the Penang client workshop.',
      receipt: attached(travel),
      status: 'SUBMITTED',
      version: 3,
      createdAt: '2026-11-24T09:00:00.000Z',
      updatedAt: '2026-11-24T09:20:00.000Z',
      submittedAt: '2026-11-24T09:20:00.000Z',
    },
    {
      claimId: demoClaimIds.rejected,
      employeeId: 'u-aisha',
      assignedManagerId: 'u-ben',
      categoryId: 'meals',
      amount: { amountMinor: 18_000, currency: 'MYR' },
      expenseDate: '2026-11-10',
      merchant: 'Lantern Kitchen',
      businessPurpose: 'Dinner with the Orchid Labs buying team.',
      receipt: attached(meals),
      status: 'REJECTED',
      version: 5,
      createdAt: '2026-11-12T08:20:00.000Z',
      updatedAt: '2026-11-13T02:15:00.000Z',
      submittedAt: '2026-11-12T08:40:00.000Z',
      reviewedAt: '2026-11-13T02:15:00.000Z',
    },
    {
      claimId: demoClaimIds.paid,
      employeeId: 'u-aisha',
      assignedManagerId: 'u-ben',
      categoryId: 'equipment',
      amount: { amountMinor: 120_000, currency: 'MYR' },
      expenseDate: '2026-10-05',
      merchant: 'Northgate Office Supply',
      businessPurpose: 'Second monitor for the home office.',
      receipt: attached(equipment),
      status: 'PAID',
      version: 6,
      createdAt: '2026-10-06T02:50:00.000Z',
      updatedAt: '2026-10-12T07:00:00.000Z',
      submittedAt: '2026-10-06T03:10:00.000Z',
      reviewedAt: '2026-10-08T01:30:00.000Z',
    },
  ];

  type Step = [
    version: number,
    action: ClaimHistoryEntry['action'],
    from: ClaimHistoryEntry['fromStatus'],
    to: ClaimHistoryEntry['toStatus'],
    actorId: string,
    occurredAt: string,
    comment?: string,
  ];
  const entries = (claimId: string, steps: Step[]): ClaimHistoryEntry[] =>
    steps.map(([version, action, from, to, actorId, occurredAt, comment]) => ({
      claimId,
      version,
      action,
      ...(from === undefined ? {} : { fromStatus: from }),
      toStatus: to,
      actorId,
      occurredAt,
      ...(comment === undefined ? {} : { comment }),
    }));

  const history: Record<string, ClaimHistoryEntry[]> = {
    [demoClaimIds.submitted]: entries(demoClaimIds.submitted, [
      [1, 'CREATE', undefined, 'DRAFT', 'u-aisha', '2026-11-24T09:00:00.000Z'],
      [
        2,
        'ATTACH_RECEIPT',
        'DRAFT',
        'DRAFT',
        'u-aisha',
        '2026-11-24T09:12:00.000Z',
      ],
      [
        3,
        'SUBMIT',
        'DRAFT',
        'SUBMITTED',
        'u-aisha',
        '2026-11-24T09:20:00.000Z',
      ],
    ]),
    [demoClaimIds.rejected]: entries(demoClaimIds.rejected, [
      [1, 'CREATE', undefined, 'DRAFT', 'u-aisha', '2026-11-12T08:20:00.000Z'],
      [
        2,
        'ATTACH_RECEIPT',
        'DRAFT',
        'DRAFT',
        'u-aisha',
        '2026-11-12T08:30:00.000Z',
      ],
      [
        3,
        'SUBMIT',
        'DRAFT',
        'SUBMITTED',
        'u-aisha',
        '2026-11-12T08:40:00.000Z',
      ],
      [
        4,
        'START_REVIEW',
        'SUBMITTED',
        'UNDER_REVIEW',
        'u-ben',
        '2026-11-13T02:00:00.000Z',
      ],
      [
        5,
        'REJECT',
        'UNDER_REVIEW',
        'REJECTED',
        'u-ben',
        '2026-11-13T02:15:00.000Z',
        'The receipt is cut off and the total is not visible. Reopen the claim, attach a full-page copy of the receipt, and resubmit.',
      ],
    ]),
    [demoClaimIds.paid]: entries(demoClaimIds.paid, [
      [1, 'CREATE', undefined, 'DRAFT', 'u-aisha', '2026-10-06T02:50:00.000Z'],
      [
        2,
        'ATTACH_RECEIPT',
        'DRAFT',
        'DRAFT',
        'u-aisha',
        '2026-10-06T03:00:00.000Z',
      ],
      [
        3,
        'SUBMIT',
        'DRAFT',
        'SUBMITTED',
        'u-aisha',
        '2026-10-06T03:10:00.000Z',
      ],
      [
        4,
        'START_REVIEW',
        'SUBMITTED',
        'UNDER_REVIEW',
        'u-ben',
        '2026-10-08T01:20:00.000Z',
      ],
      [
        5,
        'APPROVE',
        'UNDER_REVIEW',
        'APPROVED',
        'u-ben',
        '2026-10-08T01:30:00.000Z',
        'Invoice matches the amount and the equipment request.',
      ],
      [
        6,
        'MARK_PAID',
        'APPROVED',
        'PAID',
        'u-dan',
        '2026-10-12T07:00:00.000Z',
        'Paid in the October reimbursement run.',
      ],
    ]),
  };

  const base = seedState();
  return {
    state: {
      ...emptyState(),
      categories: base.categories,
      claims: Object.fromEntries(claims.map((c) => [c.claimId, c])),
      history,
    },
    receipts: [travel, meals, equipment],
  };
}

/**
 * Recreates the demo scenario in `directory`. Only a missing, empty, or
 * previously prepared demo directory is touched; anything else is refused so
 * ordinary local data can never be overwritten. The session secret is kept.
 */
export async function prepareDemoDirectory(directory: string): Promise<{
  readonly state: DatabaseState;
}> {
  let names: string[] = [];
  try {
    names = await readdir(directory);
  } catch (error) {
    if (!isMissingFile(error)) {
      throw error;
    }
  }
  if (names.length > 0 && !names.includes(demoMarkerFile)) {
    throw new Error(
      `Refusing to use ${directory} for the demo: it has other data and no ${demoMarkerFile} marker. Remove it or set CLAIMFLOW_DATA_DIR to an empty folder.`,
    );
  }
  await rm(join(directory, 'claimflow.json'), { force: true });
  await rm(join(directory, 'receipts'), { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, demoMarkerFile),
    'Created by npm run demo. Recreated on every demo start.\n',
  );

  const { state, receipts } = demoData();
  const storage = new LocalReceiptStorage(join(directory, 'receipts'));
  for (const { metadata, content } of receipts) {
    await storage.save(metadata, content);
  }
  return { state };
}
