/**
 * Automated Accessibility (WCAG 2.2 AA via axe-core) & Visual/API Regression Suite.
 * Run in CI with Playwright + @axe-core/playwright against `npm run dev` on port 3000.
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE_URL = process.env.EXERGIALAB_BASE_URL || 'http://localhost:3000';

test.describe('ExergiaLab WCAG 2.2 AA & API Regression', () => {
  test('Homepage loads without critical/serious axe violations in light & dark themes', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const lightScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const seriousLight = lightScan.violations.filter((v) =>
      ['critical', 'serious'].includes(v.impact || '')
    );
    expect(seriousLight, JSON.stringify(seriousLight, null, 2)).toEqual([]);

    // Switch to dark theme and re-scan
    await page.getByRole('button', { name: /switch to dark/i }).click();
    const darkScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const seriousDark = darkScan.violations.filter((v) =>
      ['critical', 'serious'].includes(v.impact || '')
    );
    expect(seriousDark, JSON.stringify(seriousDark, null, 2)).toEqual([]);
  });

  test('Command Palette opens via keyboard shortcut and jumps to Norway (NOR)', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');
    const searchInput = page.getByRole('combobox', { name: /command palette/i });
    await expect(searchInput).toBeVisible();
    await searchInput.fill('Norway');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Norway \(NOR\)/i).first()).toBeVisible();
  });

  test('Public REST API and dynamic OpenGraph SVG preview cards respond with valid payloads', async ({ request }) => {
    const rankRes = await request.get(`${BASE_URL}/api/v1/rankings?tier=sovereign&limit=5`);
    expect(rankRes.status()).toBe(200);
    const rankJson = await rankRes.json();
    expect(Array.isArray(rankJson.data)).toBe(true);
    expect(rankJson.data.length).toBe(5);

    const countryRes = await request.get(`${BASE_URL}/api/v1/economies/DEU`);
    expect(countryRes.status()).toBe(200);
    const countryJson = await countryRes.json();
    expect(countryJson.data.iso3_code).toBe('DEU');

    const ogRes = await request.get(`${BASE_URL}/og/DEU.svg?scenario=hormuz_disruption`);
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()['content-type']).toContain('image/svg+xml');
    const svgText = await ogRes.text();
    expect(svgText).toContain('<svg');
    expect(svgText).toContain('DEU');
  });
});
