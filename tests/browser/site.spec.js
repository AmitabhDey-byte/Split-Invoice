import { expect, test } from '@playwright/test';

test('the site reveals the workflow and stays inside a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Reject optional' }).click();
  await expect(page.getByRole('heading', { name: 'Get paid together.' })).toBeVisible();
  await page.getByRole('button', { name: 'Explore the workflow' }).click();
  await expect(page.getByRole('heading', { name: 'From agreement to receipt.' })).toBeInViewport();
  await page.getByRole('button', { name: 'Collect approvals' }).click();
  await expect(page.getByText('2 of 3 approved')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
  await page.getByRole('link', { name: 'Read about security' }).click();
  await expect(page.getByRole('heading', { name: 'Control who can act.' })).toBeVisible();
});

test('the workspace gates checkout and can revoke an approval link', async ({ page, browser }) => {
  await page.goto('/workspace');
  await page.getByRole('button', { name: 'Reject optional' }).click();
  await page.getByRole('button', { name: 'Try a sample project' }).click();
  await page.locator('.project-card').filter({ hasText: 'Orbit launch film' }).click();
  await expect(page.getByText('1 of 3 collaborators approved')).toBeVisible();
  await page.getByRole('button', { name: 'Edit split' }).click();
  await page.getByLabel('Maya Chen').fill('550');
  await page.getByLabel('Arjun Rao').fill('300');
  await page.getByRole('button', { name: 'Save split' }).click();
  await expect(page.getByText('0 of 3 collaborators approved')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open checkout' })).toHaveCount(0);

  const link = await page
    .locator('.split-row')
    .first()
    .getByRole('link', { name: 'Review' })
    .getAttribute('href');
  const otherContext = await browser.newContext();
  const guest = await otherContext.newPage();
  await guest.goto(new URL(link, page.url()).href);
  await guest.getByRole('button', { name: 'Reject optional' }).click();
  await guest.getByRole('button', { name: 'Approve amount and wallet' }).click();
  await expect(guest.getByText('You approved revision 2.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 of 3 collaborators approved')).toBeVisible();
  await page.getByRole('button', { name: 'Share links' }).click();
  await page.getByRole('button', { name: 'Replace links' }).click();
  await page.getByRole('button', { name: 'Confirm replacement' }).click();
  await expect(page.getByRole('button', { name: 'Replace links' })).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole('heading', { name: 'Link unavailable' })).toBeVisible();
  await otherContext.close();

  for (const name of ['Arjun Rao', 'Sofia Diaz']) {
    const dialog = page.getByRole('dialog');
    if (!(await dialog.isVisible()))
      await page.getByRole('button', { name: 'Share links', exact: true }).click();
    await dialog.locator('.share-row').filter({ hasText: name }).getByRole('link', { name: 'Open' }).click();
    await page.getByRole('button', { name: 'Approve amount and wallet' }).click();
    await expect(page.getByText('You approved revision 2.')).toBeVisible();
    await page.goBack();
  }
  await page.getByRole('link', { name: 'Open checkout' }).click();
  await expect(page.getByRole('button', { name: 'Pay $1,000.00 test USD' })).toBeVisible();
});

test('a nonexistent route returns a real 404 page', async ({ page }) => {
  const response = await page.goto('/not-a-route');
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
