import { expect, test } from '@playwright/test';

const CORE_ROUTES = ['/', '/explore', '/map', '/about', '/sites/ramappa-temple'];

test.describe('Puranakosh Regression Suite', () => {
  for (const route of CORE_ROUTES) {
    test(`renders ${route} cleanly without 5xx, pageerror, or horizontal overflow`, async ({
      page,
    }) => {
      const pageErrors: string[] = [];
      const serverErrors: string[] = [];

      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
      });

      const res = await page.goto(route, { waitUntil: 'domcontentloaded' });
      expect(res?.status()).toBeLessThan(400);

      await page.waitForTimeout(800);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow, `Horizontal overflow detected on ${route}`).toBe(false);
      expect(pageErrors, `Uncaught page errors on ${route}`).toEqual([]);
      expect(serverErrors, `5xx responses on ${route}`).toEqual([]);
    });
  }

  test('site detail page serves dynamic title and JSON-LD schema', async ({ page }) => {
    await page.goto('/sites/ramappa-temple', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/Ramappa Temple/i);
    const jsonLdCount = await page.locator('script[type="application/ld+json"]').count();
    expect(jsonLdCount).toBeGreaterThan(0);
  });

  test('SEO & PWA endpoints return 200', async ({ request }) => {
    for (const path of ['/robots.txt', '/sitemap.xml', '/manifest.webmanifest', '/llms.txt']) {
      const res = await request.get(path);
      expect(res.status(), `${path} status`).toBe(200);
    }
  });

  test('/about scholar correction form submits cleanly', async ({ page }) => {
    await page.goto('/about', { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder(/Monument slug/i).fill('ramappa-temple');
    await page.getByPlaceholder(/Describe the correction/i).fill('E2E regression test note');
    await page.getByRole('button', { name: /Submit Correction Note/i }).click();
    await expect(page.getByText(/Correction note staged locally/i)).toBeVisible();
  });
});
