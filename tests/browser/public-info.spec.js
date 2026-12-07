import { expect, test } from '@playwright/test';

test('public information pages are reachable through the footer and load directly', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Reject optional' }).click();
  const legal = page.getByRole('navigation', { name: 'Policies' });
  await legal.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'On this page' })
    .getByRole('link', { name: 'Cookies and retention' })
    .click();
  await expect(page).toHaveURL(/\/privacy#storage$/);
  await expect(page.getByRole('heading', { name: 'Cookies and retention' })).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);

  for (const [path, heading] of [
    ['/terms', 'Terms of Use'],
    ['/about/', 'Agree first. Get paid together.'],
    ['/contact', 'Contact'],
  ]) {
    expect((await page.goto(path)).status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
  }
});

test('the registration notice links to both policies before submission', async ({ page }) => {
  await page.goto('/register');
  const notice = page.locator('form .policy-notice');
  await expect(notice.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  await expect(notice.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms');
});
