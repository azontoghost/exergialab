/**
 * Automated Accessibility (WCAG 2.2 AA via axe-core) & Visual/API Regression Suite.
 * Run in CI with Playwright + @axe-core/playwright against the production server on port 3000.
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE_URL = process.env.EXERGIALAB_BASE_URL || 'http://localhost:3000';

test.describe('ExergiaLab WCAG 2.2 AA & API Regression', () => {
  test('Homepage loads without critical/serious axe violations in default dark & editorial cream light themes', async ({ page }) => {
    // Disable CSS color transitions during automated contrast audits so settled colors are measured
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const defaultScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const seriousDefault = defaultScan.violations.filter((v) =>
      ['critical', 'serious'].includes(v.impact || '')
    );
    expect(seriousDefault, JSON.stringify(seriousDefault, null, 2)).toEqual([]);

    // Toggle theme (Dark Charcoal Slate <-> Editorial Cream Light) and re-scan
    await page
      .getByRole('button', { name: /switch to (editorial cream light|charcoal slate dark|light|dark)/i })
      .click();
    await page.waitForTimeout(150);

    const toggledScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const seriousToggled = toggledScan.violations.filter((v) =>
      ['critical', 'serious'].includes(v.impact || '')
    );
    expect(seriousToggled, JSON.stringify(seriousToggled, null, 2)).toEqual([]);
  });

  test('Command Palette opens via keyboard shortcut and jumps to Norway (NOR)', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');
    const searchInput = page.getByRole('combobox', { name: /command palette/i });
    await expect(searchInput).toBeVisible();
    await searchInput.fill('Norway');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 2, name: /^Norway$/i })).toBeVisible();
  });

  test('Public REST API, country SEO JSON-LD, and OpenGraph SVG cards respond with valid payloads', async ({ request }) => {
    const rankRes = await request.get(`${BASE_URL}/api/v1/rankings?tier=sovereign&limit=5`);
    expect(rankRes.status()).toBe(200);
    const rankJson = await rankRes.json();
    expect(Array.isArray(rankJson.rankings)).toBe(true);
    expect(rankJson.rankings.length).toBe(5);

    const countryRes = await request.get(`${BASE_URL}/api/v1/economies/DEU`);
    expect(countryRes.status()).toBe(200);
    const countryJson = await countryRes.json();
    expect(countryJson.economy.iso3_code).toBe('DEU');

    const ogRes = await request.get(`${BASE_URL}/og/DEU.svg?scenario=hormuz_disruption`);
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()['content-type']).toContain('image/svg+xml');
    const svgText = await ogRes.text();
    expect(svgText).toContain('<svg');
    expect(svgText).toContain('DEU');

    const countryPageRes = await request.get(`${BASE_URL}/country/DEU`);
    expect(countryPageRes.status()).toBe(200);
    const html = await countryPageRes.text();
    expect(html).toContain('BreadcrumbList');
    expect(html).toContain('rel="canonical"');

    const sitemapRes = await request.get(`${BASE_URL}/sitemap.xml`);
    expect(sitemapRes.status()).toBe(200);
    expect(await sitemapRes.text()).toContain('/country/DEU');
  });
});
