import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CLAIMFLOW_HOSTED_UI_CSS } from '../lib/claimflow-stack';

const logoPath = join(
  __dirname,
  '..',
  'branding',
  'claimflow-hosted-ui-logo.png',
);
const logo = readFileSync(logoPath);

/**
 * AWS's documented classic hosted UI limits: a PNG or JPG that can scale to
 * 350 x 178 pixels, at most 100 KB, and a whole request (logo as Base64 plus
 * CSS plus headers) under 135 KB. CSS and logo are always set together.
 */
describe('classic hosted UI logo asset', () => {
  it('is a PNG with a transparent channel', () => {
    expect(logo.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    // IHDR colour type 6 is RGBA.
    expect(logo[25]).toBe(6);
  });

  it('scales within 350 x 178 pixels', () => {
    const width = logo.readUInt32BE(16);
    const height = logo.readUInt32BE(20);
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThanOrEqual(350);
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThanOrEqual(178);
  });

  it('is at most 100 KB, and the full request stays under 135 KB', () => {
    expect(logo.length).toBeLessThanOrEqual(100 * 1024);
    const base64 = Math.ceil(logo.length / 3) * 4;
    const css = Buffer.byteLength(CLAIMFLOW_HOSTED_UI_CSS, 'utf8');
    // 5 KB is the headroom AWS's own guidance leaves for headers.
    expect(base64 + css + 5 * 1024).toBeLessThan(135 * 1024);
    expect(css).toBeLessThan(3 * 1024);
  });
});
