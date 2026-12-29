import { expect, test } from '@playwright/test';

test.describe('Puranakosh v1.0 Regression Suite', () => {
  test('Homepage renders cleanly with theme toggle, CosmicCanvas guard, and audio toggle', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');
    // Allow initial CosmicCanvas animation frames to run (catches negative arc radius errors).
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );

    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Puranakosh' })).toBeVisible();

    const root = page.locator('div.min-h-screen').first();
    const initialColor = await root.evaluate(
      (el) => getComputedStyle(el).color
    );

    // Toggle Cosmic -> Parchment and confirm visual/style switch.
    const toParchmentBtn = page.getByRole('button', { name: 'Parchment Mode' });
    await expect(toParchmentBtn).toBeVisible();
    await toParchmentBtn.click();

    const toCosmicBtn = page.getByRole('button', { name: 'Cosmic Mode' });
    await expect(toCosmicBtn).toBeVisible();
    await expect(root).toHaveClass(/text-stone-900/);
    await expect
      .poll(() => root.evaluate((el) => getComputedStyle(el).color))
      .not.toBe(initialColor);

    // Toggle back to Cosmic Mode.
    await toCosmicBtn.click();
    await expect(page.getByRole('button', { name: 'Parchment Mode' })).toBeVisible();

    // Check errors accumulated during initial load, canvas render, and theme toggles.
    expect(pageErrors, `Unexpected page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(
      consoleErrors,
      `Unexpected console errors: ${consoleErrors.join(' | ')}`
    ).toEqual([]);

    // Verify AmbientAudioToggle is visible and clickable without throwing uncaught page errors.
    const audioToggle = page.getByRole('button', { name: /Om (Audio|On)/ });
    await expect(audioToggle).toBeVisible();
    await audioToggle.click();
    await expect(audioToggle).toBeVisible();
    expect(pageErrors, `Uncaught page errors after audio click: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('Typo-tolerant keyword search navigates to Lepakshi record', async ({ page }) => {
    await page.goto('/');

    const searchInput = page.getByRole('textbox', { name: 'Search Puranakosh' });
    await searchInput.fill('lepaksi');
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    await page.waitForURL('**/sites/lepakshi-veerabhadra-temple', {
      timeout: 10_000,
    });
    await expect(
      page.getByRole('heading', { level: 1, name: /Lepakshi Veerabhadra Temple/i })
    ).toBeVisible();
  });

  test('Site encyclopedia separates 3 layers and renders Story Mode & citation exports', async ({
    page,
  }) => {
    await page.goto('/sites/lepakshi-veerabhadra-temple');

    await expect(
      page.getByRole('heading', { level: 1, name: /Lepakshi Veerabhadra Temple/i })
    ).toBeVisible();

    // Visual Story Mode stepper advances Beat 1 -> Beat 2.
    await expect(
      page.getByRole('heading', { name: /Visual Story Mode/i })
    ).toBeVisible();
    await expect(page.getByText(/Beat 1 of \d+/)).toBeVisible();

    const nextButton = page.getByRole('button', { name: 'Next', exact: true });
    await expect(nextButton).toBeEnabled();
    await nextButton.click();
    await expect(page.getByText(/Beat 2 of \d+/)).toBeVisible();

    // Strict 3-layer separation across distinct containers.
    const layer1Article = page.locator('article', {
      has: page.getByRole('heading', {
        name: 'Archaeological & Inscriptional Evidence',
      }),
    });
    const layer2Article = page.locator('article', {
      has: page.getByRole('heading', {
        name: 'Traditional & Manuscript Accounts',
      }),
    });
    const layer3Section = page.locator('section', {
      has: page.getByRole('heading', {
        name: 'Cross-Layer Analysis, Divergences & Source Registry',
      }),
    });

    await expect(layer1Article).toBeVisible();
    await expect(layer2Article).toBeVisible();
    await expect(layer3Section).toBeVisible();

    await expect(
      layer1Article.getByText('Layer 1 · ASI & Epigraphy')
    ).toBeVisible();
    await expect(
      layer2Article.getByText('Layer 2 · Sthala Purana & Vedic')
    ).toBeVisible();
    await expect(
      layer3Section.getByText('Layer 3 · Scholarly Correlations & Citations')
    ).toBeVisible();

    // BibTeX / APA citation export controls render and toggle format.
    const bibtexTab = page.getByRole('button', { name: 'BibTeX', exact: true });
    const apaTab = page.getByRole('button', { name: 'APA', exact: true });
    await expect(bibtexTab).toBeVisible();
    await expect(apaTab).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Copy BibTeX citations' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Download BibTeX file' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Copy APA citations' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Download APA file' })
    ).toBeVisible();

    await apaTab.click();
    await expect(apaTab).toHaveAttribute('aria-pressed', 'true');
  });

  test('Citation-locked Semantic RAG returns cited Lepakshi passage', async ({ page }) => {
    await page.goto('/');

    const searchInput = page.getByRole('textbox', { name: 'Search Puranakosh' });
    await searchInput.fill('Vijayanagara Lepakshi');
    await page.getByRole('button', { name: 'Ask Archive (RAG)' }).click();

    const ragPanel = page.getByRole('region', { name: 'Cited Archive Passages' });
    await expect(ragPanel).toBeVisible();
    await expect(
      ragPanel.getByText(/^engine:\s*(pgvector|postgres_fts)$/)
    ).toBeVisible({ timeout: 10_000 });

    const cards = ragPanel.locator('ul > li');
    await expect(cards.first()).toBeVisible();
    const firstPassageText = await cards.first().locator('p').first().innerText();
    expect(firstPassageText.trim().length).toBeGreaterThan(20);

    const lepakshiLink = ragPanel
      .locator('a[href="/sites/lepakshi-veerabhadra-temple"]')
      .first();
    await expect(lepakshiLink).toBeVisible();

    await expect(
      ragPanel
        .locator('footer')
        .first()
        .getByText(/(Public Domain|Metadata Only) \(Sec\. 28\)/)
    ).toBeVisible();
  });

  test('Mobile viewport (390x844) renders without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const overflowCheck = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflowCheck.scrollWidth).toBeLessThanOrEqual(
      overflowCheck.innerWidth + 2
    );

    await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Ask Archive (RAG)' })
    ).toBeVisible();
  });

  test('Monument Explorer (/explore) filters to Odisha and links to Konark', async ({
    page,
  }) => {
    await page.goto('/explore');

    await expect(
      page.getByRole('heading', { level: 1, name: /Monument Explorer/i })
    ).toBeVisible();

    const stateFilters = page.getByRole('group', {
      name: 'Filter monuments by state',
    });
    await expect(stateFilters).toBeVisible();
    await expect(
      stateFilters.getByRole('button', { name: /^All \(\d+\)$/ })
    ).toBeVisible({ timeout: 10_000 });

    const odishaPill = stateFilters.getByRole('button', {
      name: /^Odisha \(\d+\)$/,
    });
    await expect(odishaPill).toBeVisible();
    await odishaPill.click();
    await expect(odishaPill).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/state=Odisha/);

    const konarkLink = page
      .locator('a[href="/sites/konark-sun-temple"]')
      .first();
    await expect(konarkLink).toBeVisible({ timeout: 10_000 });
    await expect(konarkLink.getByText('Full 3-Layer Record')).toBeVisible();
    await konarkLink.click();

    await page.waitForURL('**/sites/konark-sun-temple', { timeout: 10_000 });
    await expect(
      page.getByRole('heading', { level: 1, name: /Konark Sun Temple/i })
    ).toBeVisible();
  });

  test('Wikidata stub monument renders registry stub banner, OSM link, and no console errors', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/explore');

    const stubCard = page
      .locator('section[aria-label="Monument results"] a[href^="/sites/"]')
      .filter({ hasNotText: 'Full 3-Layer Record' })
      .first();
    await expect(stubCard).toBeVisible({ timeout: 10_000 });

    const stubHref = await stubCard.getAttribute('href');
    expect(stubHref).toBeTruthy();
    await stubCard.click();

    await page.waitForURL(`**${stubHref}`, { timeout: 10_000 });

    const stubBanner = page.getByRole('region', {
      name: 'ASI Monument Registry Stub',
    });
    await expect(stubBanner).toBeVisible();
    await expect(
      stubBanner.getByRole('heading', {
        level: 2,
        name: 'ASI Monument Registry Stub',
      })
    ).toBeVisible();
    await expect(
      stubBanner.getByText(/Indexed from Wikidata P1371 \(CC0\)/)
    ).toBeVisible();

    const osmLink = stubBanner.locator(
      'a[href^="https://www.openstreetmap.org/?mlat="]'
    );
    await expect(osmLink).toBeVisible();
    const osmHref = await osmLink.getAttribute('href');
    expect(osmHref).toMatch(
      /^https:\/\/www\.openstreetmap\.org\/\?mlat=-?\d+\.\d+&mlon=-?\d+\.\d+#map=15\/-?\d+\.\d+\/-?\d+\.\d+$/
    );

    await expect(
      stubBanner.locator('a[href="/explore?has_deep_records=true"]')
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Visual Story Mode/i })
    ).toHaveCount(0);

    expect(pageErrors, `Unexpected page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(
      consoleErrors,
      `Unexpected console errors: ${consoleErrors.join(' | ')}`
    ).toEqual([]);
  });

  test('Heritage Atlas (/map) renders Leaflet map, plotted count, and deep-archive toggle', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/map');

    await expect(
      page.getByRole('heading', { level: 1, name: /Heritage Atlas/i })
    ).toBeVisible();

    const leafletContainer = page.locator('.leaflet-container');
    await expect(leafletContainer).toBeVisible({ timeout: 10_000 });

    const countBadge = page.getByText(/^\d+\s+monuments?\s+plotted$/);
    await expect(countBadge).toBeVisible({ timeout: 10_000 });
    const initialCountText = await countBadge.innerText();
    const initialCount = Number.parseInt(initialCountText, 10);
    expect(initialCount).toBeGreaterThan(0);

    const deepToggle = page.getByRole('button', {
      name: 'Deep 3-Layer Archives Only',
    });
    await expect(deepToggle).toBeVisible();
    await expect(deepToggle).toHaveAttribute('aria-pressed', 'false');
    await deepToggle.click();

    await expect(deepToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/has_deep_records=true/);
    await expect(countBadge).toBeVisible({ timeout: 10_000 });
    await expect
      .poll(async () => Number.parseInt(await countBadge.innerText(), 10))
      .toBeGreaterThan(0);
    await expect
      .poll(async () => Number.parseInt(await countBadge.innerText(), 10))
      .toBeLessThan(initialCount);

    expect(pageErrors, `Unexpected page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(
      consoleErrors,
      `Unexpected console errors: ${consoleErrors.join(' | ')}`
    ).toEqual([]);
  });
});
