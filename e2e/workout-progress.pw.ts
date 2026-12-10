import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Europe/Ljubljana' });

test('stranka lahko prebere graf in podatke ter izbere drugo vajo', async ({ page }) => {
  const profile = { id: 'TEST_ONLY', ime: 'Test', priimek: 'Stranka', role: 'stranka' };
  let hasResults = false;
  await page.route('https://example.supabase.co/auth/v1/token**', (route) =>
    route.fulfill({
      json: {
        access_token: 'test-token',
        refresh_token: 'test-refresh',
        token_type: 'bearer',
        expires_in: 3600,
        user: { ...profile, email: 'test@example.com' },
      },
    }),
  );
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/me') return route.fulfill({ json: profile });
    if (url.pathname === '/api/progress/exercises') {
      return route.fulfill({
        json: hasResults
          ? [
              { id: '1', name: 'Počep' },
              { id: '2', name: 'Potisk' },
            ]
          : [],
      });
    }
    if (url.pathname.startsWith('/api/progress/exercises/')) {
      expect(url.searchParams.get('timeZone')).toBe('Europe/Ljubljana');
      return route.fulfill({
        json: url.pathname.endsWith('/1')
          ? [
              { date: '2026-04-02', weight_kg: 50 },
              { date: '2026-04-03', weight_kg: 95.5 },
            ]
          : [{ date: '2026-04-02', weight_kg: 40 }],
      });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#email').fill('test@example.com');
  await page.locator('#password').fill('test-password');
  await page.getByRole('button', { name: 'Prijava', exact: true }).click();
  await page.getByRole('button', { name: 'Napredek', exact: true }).click();
  await expect(
    page.getByText('Za prikaz napredka zabeležite serijo in zaključite trening.'),
  ).toBeVisible();
  hasResults = true;
  await page.getByRole('button', { name: 'Programi', exact: true }).click();
  await page.getByRole('button', { name: 'Napredek', exact: true }).click();
  const graph = page.getByRole('img', { name: /Počep/ });
  await expect(graph).toBeVisible();
  await expect
    .poll(() =>
      graph.evaluate((element: HTMLCanvasElement) =>
        element
          .getContext('2d')
          ?.getImageData(0, 0, element.width, element.height)
          .data.some(Boolean),
      ),
    )
    .toBe(true);
  await page.getByText('Podatki grafa').click();
  await expect(page.getByRole('cell', { name: '95,5' })).toBeVisible();
  await page.getByLabel('Vaja', { exact: true }).selectOption({ label: 'Potisk' });
  await expect(page.getByRole('img', { name: /Potisk/ })).toBeVisible();
  await expect(graph).toHaveCount(0);
  await page.getByText('Podatki grafa').click();
  await expect(page.getByRole('cell', { name: '40' })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 750 });
  await expect(page.getByRole('img', { name: /Potisk/ })).toBeInViewport();
});
