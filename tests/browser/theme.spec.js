import { expect, test } from '@playwright/test';

test('the header switches the full site and the night artwork stays dark', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Reject optional' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.night-hero')).toHaveCSS('color-scheme', 'dark');
  await expect(page.locator('.night-hero')).toHaveCSS('color', 'rgb(245, 239, 226)');
  await expect(page.locator('.landing-header')).toHaveCSS('background-color', 'rgb(252, 253, 249)');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);

  const toggle = page.getByRole('button', { name: 'Switch to dark mode' });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeFocused();
  await page.getByRole('link', { name: 'Open workspace' }).first().click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('.auth-card')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByRole('button', { name: 'Try a sample project' }).click();
  await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
});

test('theme persistence follows optional cookie consent', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/help');
  await page.getByRole('button', { name: 'Accept optional' }).click();
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect
    .poll(async () => (await context.cookies()).find((item) => item.name === 'split_color_theme')?.value)
    .toBe('light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.help-assistant')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByRole('button', { name: 'Cookie settings' }).click();
  await page.getByRole('button', { name: 'Reject optional' }).click();
  await expect
    .poll(async () => (await context.cookies()).some((item) => item.name === 'split_color_theme'))
    .toBe(false);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
