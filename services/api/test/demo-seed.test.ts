import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  demoClaimIds,
  demoData,
  demoMarkerFile,
  prepareDemoDirectory,
} from '../src/adapters/local/demo-seed.js';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((d) => rm(d, { recursive: true, force: true })),
  );
});

async function tempDirectory() {
  const directory = await mkdtemp(join(tmpdir(), 'claimflow-demo-'));
  directories.push(directory);
  return directory;
}

describe('demo data', () => {
  it('has coherent history for every claim', () => {
    const { state } = demoData();
    expect(Object.keys(state.claims).sort()).toEqual(
      Object.values(demoClaimIds).sort(),
    );
    for (const claim of Object.values(state.claims)) {
      const history = state.history[claim.claimId] ?? [];
      expect(history.map((e) => e.version)).toEqual(
        history.map((_, index) => index + 1),
      );
      expect(history.at(-1)?.version).toBe(claim.version);
      expect(history.at(-1)?.toStatus).toBe(claim.status);
      expect(state.categories[claim.categoryId ?? '']).toBeDefined();
    }
  });

  it('seeds the three scenarios', () => {
    const { state } = demoData();
    expect(state.claims[demoClaimIds.submitted]).toMatchObject({
      employeeId: 'u-aisha',
      assignedManagerId: 'u-ben',
      status: 'SUBMITTED',
    });
    const rejection = state.history[demoClaimIds.rejected]?.at(-1);
    expect(rejection?.action).toBe('REJECT');
    expect(rejection?.comment).toMatch(/attach/i);
    expect(state.claims[demoClaimIds.paid]?.status).toBe('PAID');
  });

  it('writes receipts whose metadata matches the stored bytes', async () => {
    const directory = await tempDirectory();
    await prepareDemoDirectory(directory);
    for (const { metadata } of demoData().receipts) {
      const bytes = await readFile(
        join(directory, 'receipts', `${metadata.receiptId}.bin`),
      );
      expect(bytes.byteLength).toBe(metadata.sizeBytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(
        metadata.checksumSha256,
      );
      expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    }
  });
});

describe('prepareDemoDirectory', () => {
  it('can be repeated in its own directory', async () => {
    const directory = await tempDirectory();
    await prepareDemoDirectory(directory);
    await prepareDemoDirectory(directory);
    expect(await readFile(join(directory, demoMarkerFile), 'utf8')).toContain(
      'demo',
    );
  });

  it('refuses a directory holding other data', async () => {
    const directory = await tempDirectory();
    const database = join(directory, 'claimflow.json');
    await writeFile(database, '{"keep":true}');
    await expect(prepareDemoDirectory(directory)).rejects.toThrow(/Refusing/);
    expect(await readFile(database, 'utf8')).toBe('{"keep":true}');
  });
});
