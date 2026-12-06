/**
 * Writes `CLAIMFLOW_HOSTED_UI_CSS`, the source of truth for the classic hosted
 * UI styling, to a file, byte for byte. The operator procedure in
 * `branding/README.md` applies this file together with the logo, so the CSS
 * that Cognito serves is always the CSS in this commit.
 *
 * Usage: npx tsx branding/write-hosted-ui-css.ts <output-file>
 *
 * It only reads this repository and writes the one file named. It makes no
 * network or AWS call.
 */
import { writeFileSync } from 'node:fs';

import { CLAIMFLOW_HOSTED_UI_CSS } from '../lib/claimflow-stack';

const target = process.argv[2];
if (target === undefined) {
  console.error('Usage: npx tsx branding/write-hosted-ui-css.ts <output-file>');
  process.exit(1);
}
writeFileSync(target, CLAIMFLOW_HOSTED_UI_CSS, 'utf8');
console.log(
  `Wrote ${CLAIMFLOW_HOSTED_UI_CSS.length} characters of hosted UI CSS to ${target}`,
);
