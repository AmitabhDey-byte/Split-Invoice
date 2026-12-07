import { expect, test } from '@playwright/test';

test('rejecting optional cookies leaves document-grounded help available', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/help');
  await page.getByRole('button', { name: 'Reject optional' }).click();
  await page.getByRole('button', { name: 'My review link expired' }).click();
  await expect(page.getByRole('log')).toContainText('Ask the project owner for a new link');
  const source = page
    .getByRole('log')
    .getByRole('link', { name: 'A review link expired or stopped working' });
  await expect(source).toHaveAttribute('href', '/help#expired-link');
  await source.click();
  await expect(
    page.getByRole('heading', { name: 'A review link expired or stopped working' }),
  ).toBeInViewport();
  await page.getByRole('button', { name: 'Clear conversation' }).click();
  await expect(page.getByRole('log')).toBeEmpty();
  await page.getByRole('button', { name: 'Minimize assistant' }).click();
  expect((await context.cookies()).some((cookie) => cookie.name === 'split_help_panel')).toBe(false);
});

test('consent persists and withdrawing it clears the saved help preference', async ({ page, context }) => {
  await page.goto('/help');
  expect(await context.cookies()).toEqual([]);
  await page.getByRole('button', { name: 'Accept optional' }).click();
  await page.getByRole('button', { name: 'Minimize assistant' }).click();
  expect((await context.cookies()).find((cookie) => cookie.name === 'split_help_panel')?.value).toBe(
    'closed',
  );
  await page.reload();
  await expect(page.getByRole('button', { name: 'Open assistant' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Cookie preferences' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cookie settings' }).click();
  await expect(page.getByRole('button', { name: 'Reject optional' })).toBeFocused();
  await page.getByRole('button', { name: 'Reject optional' }).click();
  await expect
    .poll(async () => (await context.cookies()).map((cookie) => cookie.name))
    .toEqual(['split_cookie_choice_v2']);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Minimize assistant' })).toBeVisible();
});
