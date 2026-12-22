import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const claimId = 'demo-claim-travel';

/** The page must not scroll sideways at phone width. */
async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

/** The page must have no WCAG 2.x A/AA violations that axe can detect. */
async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  // Guard against a vacuous pass: axe must actually have evaluated rules.
  expect(results.passes.length).toBeGreaterThan(0);
  expect(
    results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      targets: violation.nodes.map((node) => node.target.join(' ')),
    })),
  ).toEqual([]);
}

async function historyActions(page: Page): Promise<string[]> {
  const response = await page.request.get(`/api/v1/claims/${claimId}/history`);
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as {
    items: { action: string }[];
  };
  return body.items.map((entry) => entry.action);
}

test('manager starts a review, recovers from a failed decision, and decides once', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // The explicit demo entry opens Ben Tan's queue with the seeded claim.
  await page.goto('/demo/review');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Review queue' }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page
    .getByRole('link', { name: /Harbour Rail/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/claims/${claimId}$`));
  await expectNoHorizontalOverflow(page);
  await expectNoAxeViolations(page);

  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.getByText('Review started.')).toBeVisible();
  const comment = page.getByLabel('Decision comment (required)');
  await expect(comment).toBeVisible();
  expect(await historyActions(page)).toContain('START_REVIEW');

  // A decision without a comment sends focus to the field that needs it.
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(comment).toBeFocused();
  await expect(
    page.getByText('Add a comment explaining your decision.'),
  ).toBeVisible();
  expect(await historyActions(page)).not.toContain('APPROVE');
  await expectNoHorizontalOverflow(page);
  await expectNoAxeViolations(page);

  // Fail the first approve before it reaches the API. The web client resends
  // a request that fails in transit once, so both attempts of this first
  // click are aborted; the reviewer's own retry is the third request.
  let approveRequests = 0;
  await page.route(`**/api/v1/claims/${claimId}/approve`, async (route) => {
    approveRequests += 1;
    if (approveRequests <= 2) {
      await route.abort('failed');
    } else {
      await route.continue();
    }
  });

  // Keyboard only: type the comment, tab to Approve, press Enter.
  await page.keyboard.type('Rail fare matches the receipt.');
  await expect(comment).toHaveValue('Rail fare matches the receipt.');
  await page.keyboard.press('Tab');
  const approve = page.getByRole('button', { name: 'Approve' });
  await expect(approve).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('alert')).toBeVisible();
  expect(approveRequests).toBe(2);
  await expect(comment).toHaveValue('Rail fare matches the receipt.');
  expect(await historyActions(page)).not.toContain('APPROVE');
  await expectNoHorizontalOverflow(page);

  // Retry the same decision.
  await approve.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Claim approved.')).toBeVisible();
  expect(approveRequests).toBe(3);

  const actions = await historyActions(page);
  expect(actions.filter((action) => action === 'APPROVE')).toHaveLength(1);
  expect(actions).toEqual([
    'CREATE',
    'ATTACH_RECEIPT',
    'SUBMIT',
    'START_REVIEW',
    'APPROVE',
  ]);
  await expectNoHorizontalOverflow(page);
});
