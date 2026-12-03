import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type { LiveEconomyRow, LiveEmpiricalBundle } from './src/types/energy';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const LIVE_DATA_PATH = path.resolve(ROOT_DIR, 'public', 'data', 'exergialab_live.json');
const ISO_REGEX = /^[A-Za-z0-9_-]{2,8}$/;

const ALLOWED_RANK_METRICS = new Set([
  'de_esi',
  'sj_esi',
  's_fossil',
  's_mineral',
  's_flex',
  'e_safe',
  'j_just',
  't_tca',
  'bayesian_post_ej',
]);

const SCENARIO_LABELS: Record<string, string> = {
  baseline: '2025 Baseline Calibration',
  hormuz_disruption: 'Strait of Hormuz Chokepoint Shock',
  mineral_embargo: 'Critical Mineral & Polysilicon Embargo',
  winter_dunkelflaute: 'Winter Dunkelflaute Stress',
  grid_flex_buildout: '2035 Grid Flexibility Buildout',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

interface DataIndex {
  bundle: LiveEmpiricalBundle;
  byIso: Map<string, LiveEconomyRow>;
  deRankByIso: Map<string, number>;
  sjRankByIso: Map<string, number>;
}

let cachedIndex: DataIndex | null = null;

function loadLiveDataIndex(): DataIndex | null {
  if (cachedIndex) return cachedIndex;
  try {
    const raw = fs.readFileSync(LIVE_DATA_PATH, 'utf-8');
    const bundle = JSON.parse(raw) as LiveEmpiricalBundle;
    const byIso = new Map<string, LiveEconomyRow>();
    for (const row of bundle.economies) {
      byIso.set(row.iso3_code.toUpperCase(), row);
    }

    const byDe = [...bundle.economies].sort((a, b) => b.de_esi - a.de_esi);
    const bySj = [...bundle.economies].sort((a, b) => b.sj_esi - a.sj_esi);
    const deRankByIso = new Map<string, number>();
    const sjRankByIso = new Map<string, number>();
    byDe.forEach((r, idx) => deRankByIso.set(r.iso3_code.toUpperCase(), idx + 1));
    bySj.forEach((r, idx) => sjRankByIso.set(r.iso3_code.toUpperCase(), idx + 1));

    cachedIndex = { bundle, byIso, deRankByIso, sjRankByIso };
    return cachedIndex;
  } catch {
    return null;
  }
}

function buildOgCardSvg(
  row: LiveEconomyRow,
  deRank: number,
  sjRank: number,
  total: number,
  scenarioKey: string,
  vsRow?: LiveEconomyRow
): string {
  const scenarioLabel = SCENARIO_LABELS[scenarioKey] ?? SCENARIO_LABELS.baseline;
  const safeName = escapeHtml(row.country_name);
  const safeIso = escapeHtml(row.iso3_code);
  const safeRegion = escapeHtml(row.region_group);
  const safeScenario = escapeHtml(scenarioLabel);

  if (vsRow) {
    const safeVsName = escapeHtml(vsRow.country_name);
    const safeVsIso = escapeHtml(vsRow.iso3_code);
    const deDiff = (row.de_esi - vsRow.de_esi) * 100;
    const sjDiff = (row.sj_esi - vsRow.sj_esi) * 100;
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0c1220"/>
  <rect x="0" y="0" width="1200" height="8" fill="#b08d57"/>
  <rect x="44" y="42" width="1112" height="546" rx="14" fill="#111a2e" stroke="#243554" stroke-width="1.5"/>
  <text x="84" y="96" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#f8fafc">ExergiaLab · Head-to-Head Transition Comparison</text>
  <text x="84" y="130" font-family="ui-monospace, monospace" font-size="16" fill="#d4af6a">${safeScenario} · DOI: 10.5281/zenodo.24768655</text>

  <rect x="84" y="168" width="490" height="310" rx="10" fill="#16233d" stroke="#2f4a75" stroke-width="1.2"/>
  <text x="114" y="216" font-family="system-ui, sans-serif" font-size="32" font-weight="700" fill="#f8fafc">${safeName} (${safeIso})</text>
  <text x="114" y="246" font-family="ui-monospace, monospace" font-size="15" fill="#94a3b8">${safeRegion} · Rank #${deRank}/${total}</text>
  <text x="114" y="318" font-family="ui-monospace, monospace" font-size="48" font-weight="700" fill="#60a5fa">${row.de_esi.toFixed(3)}</text>
  <text x="114" y="346" font-family="system-ui, sans-serif" font-size="16" fill="#cbd5e1">DE-ESI Security Index</text>
  <text x="330" y="318" font-family="ui-monospace, monospace" font-size="48" font-weight="700" fill="#34d399">${row.sj_esi.toFixed(3)}</text>
  <text x="330" y="346" font-family="system-ui, sans-serif" font-size="16" fill="#cbd5e1">SJ-ESI Sustainability</text>
  <text x="114" y="420" font-family="ui-monospace, monospace" font-size="16" fill="#cbd5e1">Fossil ${row.s_fossil.toFixed(2)} · Mineral ${row.s_mineral.toFixed(2)} · Flex ${row.s_flex.toFixed(2)}</text>
  <text x="114" y="448" font-family="ui-monospace, monospace" font-size="15" fill="#94a3b8">Bayesian TPES: ${row.bayesian_post_ej.toFixed(2)} EJ [${row.bayesian_ci95_low_ej.toFixed(1)}–${row.bayesian_ci95_high_ej.toFixed(1)}]</text>

  <rect x="626" y="168" width="490" height="310" rx="10" fill="#16233d" stroke="#2f4a75" stroke-width="1.2"/>
  <text x="656" y="216" font-family="system-ui, sans-serif" font-size="32" font-weight="700" fill="#f8fafc">${safeVsName} (${safeVsIso})</text>
  <text x="656" y="246" font-family="ui-monospace, monospace" font-size="15" fill="#94a3b8">${escapeHtml(vsRow.region_group)}</text>
  <text x="656" y="318" font-family="ui-monospace, monospace" font-size="48" font-weight="700" fill="#60a5fa">${vsRow.de_esi.toFixed(3)}</text>
  <text x="656" y="346" font-family="system-ui, sans-serif" font-size="16" fill="#cbd5e1">DE-ESI Security Index</text>
  <text x="872" y="318" font-family="ui-monospace, monospace" font-size="48" font-weight="700" fill="#34d399">${vsRow.sj_esi.toFixed(3)}</text>
  <text x="872" y="346" font-family="system-ui, sans-serif" font-size="16" fill="#cbd5e1">SJ-ESI Sustainability</text>
  <text x="656" y="420" font-family="ui-monospace, monospace" font-size="16" fill="#cbd5e1">Fossil ${vsRow.s_fossil.toFixed(2)} · Mineral ${vsRow.s_mineral.toFixed(2)} · Flex ${vsRow.s_flex.toFixed(2)}</text>
  <text x="656" y="448" font-family="ui-monospace, monospace" font-size="15" fill="#94a3b8">Bayesian TPES: ${vsRow.bayesian_post_ej.toFixed(2)} EJ [${vsRow.bayesian_ci95_low_ej.toFixed(1)}–${vsRow.bayesian_ci95_high_ej.toFixed(1)}]</text>

  <text x="84" y="544" font-family="ui-monospace, monospace" font-size="18" fill="#e2e8f0">Δ (${safeIso} − ${safeVsIso}): DE-ESI ${deDiff >= 0 ? '+' : ''}${deDiff.toFixed(1)} pts · SJ-ESI ${sjDiff >= 0 ? '+' : ''}${sjDiff.toFixed(1)} pts</text>
</svg>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0c1220"/>
  <rect x="0" y="0" width="1200" height="8" fill="#b08d57"/>
  <rect x="44" y="42" width="1112" height="546" rx="14" fill="#111a2e" stroke="#243554" stroke-width="1.5"/>

  <text x="84" y="96" font-family="Georgia, serif" font-size="26" font-weight="700" fill="#d4af6a">ExergiaLab · Global Energy Security &amp; Sustainability Scorecard</text>
  <text x="84" y="158" font-family="system-ui, sans-serif" font-size="48" font-weight="700" fill="#f8fafc">${safeName} (${safeIso})</text>
  <text x="84" y="196" font-family="ui-monospace, monospace" font-size="18" fill="#94a3b8">${safeRegion} · ${safeScenario} · ${row.is_sovereign_tier === 1 ? 'Sovereign Tier' : 'Extended Territory'}</text>

  <rect x="84" y="234" width="320" height="196" rx="10" fill="#16233d" stroke="#2f4a75" stroke-width="1.2"/>
  <text x="110" y="274" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="#93c5fd">DUAL-ERA SECURITY (DE-ESI)</text>
  <text x="110" y="346" font-family="ui-monospace, monospace" font-size="58" font-weight="700" fill="#f8fafc">${row.de_esi.toFixed(3)}</text>
  <text x="110" y="388" font-family="ui-monospace, monospace" font-size="17" fill="#cbd5e1">Global Rank #${deRank} / ${total}</text>
  <text x="110" y="412" font-family="ui-monospace, monospace" font-size="14" fill="#94a3b8">Fossil ${row.s_fossil.toFixed(2)} · Mineral ${row.s_mineral.toFixed(2)} · Flex ${row.s_flex.toFixed(2)}</text>

  <rect x="440" y="234" width="320" height="196" rx="10" fill="#16233d" stroke="#2f4a75" stroke-width="1.2"/>
  <text x="466" y="274" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="#6ee7b7">SAFE &amp; JUST (SJ-ESI)</text>
  <text x="466" y="346" font-family="ui-monospace, monospace" font-size="58" font-weight="700" fill="#f8fafc">${row.sj_esi.toFixed(3)}</text>
  <text x="466" y="388" font-family="ui-monospace, monospace" font-size="17" fill="#cbd5e1">Global Rank #${sjRank} / ${total}</text>
  <text x="466" y="412" font-family="ui-monospace, monospace" font-size="14" fill="#94a3b8">Safe ${row.e_safe.toFixed(2)} · Just ${row.j_just.toFixed(2)} · TCA ${row.t_tca.toFixed(2)}</text>

  <rect x="796" y="234" width="320" height="196" rx="10" fill="#16233d" stroke="#2f4a75" stroke-width="1.2"/>
  <text x="822" y="274" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="#fcd34d">BAYESIAN TPES (95% CI)</text>
  <text x="822" y="346" font-family="ui-monospace, monospace" font-size="50" font-weight="700" fill="#f8fafc">${row.bayesian_post_ej.toFixed(2)} EJ</text>
  <text x="822" y="388" font-family="ui-monospace, monospace" font-size="16" fill="#cbd5e1">[${row.bayesian_ci95_low_ej.toFixed(2)} – ${row.bayesian_ci95_high_ej.toFixed(2)} EJ]</text>
  <text x="822" y="412" font-family="ui-monospace, monospace" font-size="14" fill="#94a3b8">Uncertainty ±${row.rel_uncertainty_pct.toFixed(1)}% · MEF ${row.mef_elec_g_kwh.toFixed(0)} g/kWh</text>

  <line x1="84" y1="478" x2="1116" y2="478" stroke="#243554" stroke-width="1"/>
  <text x="84" y="524" font-family="system-ui, sans-serif" font-size="18" fill="#cbd5e1">Open-Access Carnot Exergy MRIO, Hourly ERA5 Dispatch &amp; Bayesian Harmonizer</text>
  <text x="84" y="554" font-family="ui-monospace, monospace" font-size="15" fill="#d4af6a">DOI: 10.5281/zenodo.24768655 · ExergiaLab v1.1.2</text>
</svg>`;
}

function getBaseOrigin(req: express.Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // -------------------------------------------------------------------------
  // Public Read-Only REST / JSON API (/api/v1/*)
  // -------------------------------------------------------------------------
  app.get('/api/v1/metadata', (_req, res) => {
    const idx = loadLiveDataIndex();
    if (!idx) {
      res.status(503).json({ error: 'Empirical databank unavailable' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      name: 'ExergiaLab Open Energy Security & Sustainability API',
      version: 'v1.1.2',
      doi: 'https://doi.org/10.5281/zenodo.24768655',
      license: 'CC-BY-4.0 / MIT',
      metadata: idx.bundle.metadata,
      endpoints: [
        '/api/v1/metadata',
        '/api/v1/economies?tier=sovereign&region=Europe&limit=50',
        '/api/v1/economies/DEU',
        '/api/v1/rankings?tier=sovereign&metric=de_esi&limit=25',
        '/og/DEU.svg?scenario=hormuz_disruption',
        '/country/DEU?scenario=hormuz_disruption',
        '/embed/scorecard/DEU',
      ],
    });
  });

  app.get('/api/v1/economies', (req, res) => {
    const idx = loadLiveDataIndex();
    if (!idx) {
      res.status(503).json({ error: 'Empirical databank unavailable' });
      return;
    }
    const tier = typeof req.query.tier === 'string' ? req.query.tier : 'all';
    const region = typeof req.query.region === 'string' ? req.query.region : 'All';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase().slice(0, 64) : '';
    const limit = clampInt(req.query.limit, 50, 1, 300);
    const offset = clampInt(req.query.offset, 0, 0, 500);

    let list = idx.bundle.economies;
    if (tier === 'sovereign') {
      list = list.filter((e) => e.is_sovereign_tier === 1);
    }
    if (region !== 'All') {
      list = list.filter((e) => e.region_group.toLowerCase() === region.toLowerCase());
    }
    if (search) {
      list = list.filter(
        (e) =>
          e.iso3_code.toLowerCase().includes(search) ||
          e.country_name.toLowerCase().includes(search)
      );
    }

    const total = list.length;
    const data = list.slice(offset, offset + limit).map((e) => ({
      ...e,
      de_rank_global: idx.deRankByIso.get(e.iso3_code.toUpperCase()) ?? null,
      sj_rank_global: idx.sjRankByIso.get(e.iso3_code.toUpperCase()) ?? null,
    }));

    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      doi: 'https://doi.org/10.5281/zenodo.24768655',
      total,
      limit,
      offset,
      data,
    });
  });

  app.get('/api/v1/economies/:iso', (req, res) => {
    const rawIso = req.params.iso ?? '';
    if (!ISO_REGEX.test(rawIso)) {
      res.status(400).json({ error: 'Invalid ISO-3166 alpha-3 identifier' });
      return;
    }
    const idx = loadLiveDataIndex();
    if (!idx) {
      res.status(503).json({ error: 'Empirical databank unavailable' });
      return;
    }
    const key = rawIso.toUpperCase();
    const row = idx.byIso.get(key);
    if (!row) {
      res.status(404).json({ error: `Territory '${key}' not found in empirical bundle` });
      return;
    }

    const hourly = idx.bundle.hourly_marginal.find((h) => h.iso3_code.toUpperCase() === key) ?? null;
    const loadShocks = idx.bundle.load_shock_counterfactuals.filter(
      (l) => l.iso3_code.toUpperCase() === key
    );
    const mrio = idx.bundle.mrio_regional.find((m) => m.region_iso3.toUpperCase() === key) ?? null;

    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      doi: 'https://doi.org/10.5281/zenodo.24768655',
      economy: {
        ...row,
        de_rank_global: idx.deRankByIso.get(key) ?? null,
        sj_rank_global: idx.sjRankByIso.get(key) ?? null,
        total_economies: idx.bundle.economies.length,
      },
      hourly_marginal: hourly,
      load_shock_counterfactuals: loadShocks,
      mrio_regional: mrio,
    });
  });

  app.get('/api/v1/rankings', (req, res) => {
    const idx = loadLiveDataIndex();
    if (!idx) {
      res.status(503).json({ error: 'Empirical databank unavailable' });
      return;
    }
    const tier = typeof req.query.tier === 'string' ? req.query.tier : 'all';
    const region = typeof req.query.region === 'string' ? req.query.region : 'All';
    const rawMetric = typeof req.query.metric === 'string' ? req.query.metric : 'de_esi';
    const metric = ALLOWED_RANK_METRICS.has(rawMetric) ? rawMetric : 'de_esi';
    const limit = clampInt(req.query.limit, 25, 1, 300);
    const offset = clampInt(req.query.offset, 0, 0, 500);

    let list = [...idx.bundle.economies];
    if (tier === 'sovereign') {
      list = list.filter((e) => e.is_sovereign_tier === 1);
    }
    if (region !== 'All') {
      list = list.filter((e) => e.region_group.toLowerCase() === region.toLowerCase());
    }

    list.sort((a, b) => {
      const av = Number((a as unknown as Record<string, unknown>)[metric] ?? 0);
      const bv = Number((b as unknown as Record<string, unknown>)[metric] ?? 0);
      return bv - av;
    });

    const ranked = list.slice(offset, offset + limit).map((e, i) => ({
      rank: offset + i + 1,
      iso3_code: e.iso3_code,
      country_name: e.country_name,
      region_group: e.region_group,
      is_sovereign_tier: e.is_sovereign_tier,
      metric,
      value: Number((e as unknown as Record<string, unknown>)[metric] ?? 0),
      de_esi: e.de_esi,
      sj_esi: e.sj_esi,
      bayesian_post_ej: e.bayesian_post_ej,
      rel_uncertainty_pct: e.rel_uncertainty_pct,
    }));

    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      doi: 'https://doi.org/10.5281/zenodo.24768655',
      tier,
      region,
      metric,
      total: list.length,
      limit,
      offset,
      rankings: ranked,
    });
  });

  // -------------------------------------------------------------------------
  // Dynamic Server-Rendered OpenGraph Social Preview Image (/og/:iso.svg)
  // -------------------------------------------------------------------------
  app.get('/og/:iso.svg', (req, res) => {
    const rawIso = req.params.iso ?? '';
    if (!ISO_REGEX.test(rawIso)) {
      res.status(400).send('Invalid ISO code');
      return;
    }
    const idx = loadLiveDataIndex();
    if (!idx) {
      res.status(503).send('Databank unavailable');
      return;
    }
    const key = rawIso.toUpperCase();
    const row = idx.byIso.get(key) ?? idx.bundle.economies[0];
    const scenarioRaw = typeof req.query.scenario === 'string' ? req.query.scenario : 'baseline';
    const scenario = scenarioRaw in SCENARIO_LABELS ? scenarioRaw : 'baseline';
    const vsRaw = typeof req.query.vs === 'string' && ISO_REGEX.test(req.query.vs) ? req.query.vs.toUpperCase() : '';
    const vsRow = vsRaw ? idx.byIso.get(vsRaw) : undefined;

    const svg = buildOgCardSvg(
      row,
      idx.deRankByIso.get(row.iso3_code.toUpperCase()) ?? 1,
      idx.sjRankByIso.get(row.iso3_code.toUpperCase()) ?? 1,
      idx.bundle.economies.length,
      scenario,
      vsRow
    );
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(svg);
  });

  // -------------------------------------------------------------------------
  // Vite Dev Middleware or Production Static Files + Per-Country SSR OG Meta
  // -------------------------------------------------------------------------
  let vite: Awaited<ReturnType<typeof createViteServer>> | null = null;
  if (!IS_PROD) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(ROOT_DIR, 'dist'), { index: false }));
  }

  const safeJsonLd = (payload: unknown): string =>
    JSON.stringify(payload)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026');

  const buildCountryStructuredData = (
    row: LiveEconomyRow,
    deRank: number,
    sjRank: number,
    total: number,
    origin: string,
    canonical: string,
    scenarioLabel: string,
    desc: string
  ) => {
    const regionUrl = `${origin}/?tab=indices&region=${encodeURIComponent(row.region_group)}`;
    const indicesUrl = `${origin}/?tab=indices`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          '@id': `${canonical}#breadcrumb`,
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'ExergiaLab',
              item: `${origin}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Global Energy Indices',
              item: indicesUrl,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: row.region_group,
              item: regionUrl,
            },
            {
              '@type': 'ListItem',
              position: 4,
              name: `${row.country_name} (${row.iso3_code})`,
              item: canonical,
            },
          ],
        },
        {
          '@type': 'Dataset',
          '@id': `${canonical}#dataset`,
          name: `${row.country_name} (${row.iso3_code}) Dual-Era Energy Security (DE-ESI) & Safe-Just Sustainability (SJ-ESI) Profile`,
          alternateName: `${row.iso3_code} Energy Security & Sustainability Index (${scenarioLabel})`,
          description: desc,
          url: canonical,
          identifier: 'https://doi.org/10.5281/zenodo.24768655',
          version: 'v1.1.2',
          license: 'https://creativecommons.org/licenses/by/4.0/',
          isAccessibleForFree: true,
          creator: {
            '@type': 'Person',
            name: 'Samuel Asumadu Sarkodie',
            sameAs: 'https://orcid.org/0000-0001-5035-5983',
          },
          spatialCoverage: {
            '@type': 'Place',
            name: row.country_name,
            identifier: row.iso3_code,
          },
          temporalCoverage: '2000/2025',
          keywords: [
            row.country_name,
            row.iso3_code,
            row.region_group,
            'DE-ESI',
            'SJ-ESI',
            'Dual-Era Energy Security Index',
            'Safe and Just Energy Sustainability Index',
            'Carnot Exergy MRIO',
            'Bayesian TPES',
          ],
          variableMeasured: [
            {
              '@type': 'PropertyValue',
              name: 'Dual-Era Energy Security Index (DE-ESI)',
              value: Number(row.de_esi.toFixed(4)),
              minValue: 0,
              maxValue: 1,
              description: `Global rank #${deRank} of ${total} territories`,
            },
            {
              '@type': 'PropertyValue',
              name: 'Safe & Just Energy Sustainability Index (SJ-ESI)',
              value: Number(row.sj_esi.toFixed(4)),
              minValue: 0,
              maxValue: 1,
              description: `Global rank #${sjRank} of ${total} territories`,
            },
            {
              '@type': 'PropertyValue',
              name: 'Fossil Supply Security Pillar (S_fossil)',
              value: Number(row.s_fossil.toFixed(4)),
              minValue: 0,
              maxValue: 1,
            },
            {
              '@type': 'PropertyValue',
              name: 'Critical Mineral Security Pillar (S_mineral)',
              value: Number(row.s_mineral.toFixed(4)),
              minValue: 0,
              maxValue: 1,
            },
            {
              '@type': 'PropertyValue',
              name: 'Grid Flexibility & SAIDI Pillar (S_flex)',
              value: Number(row.s_flex.toFixed(4)),
              minValue: 0,
              maxValue: 1,
            },
            {
              '@type': 'PropertyValue',
              name: 'Planetary Boundary Safe Pillar (E_safe)',
              value: Number(row.e_safe.toFixed(4)),
              minValue: 0,
              maxValue: 1,
            },
            {
              '@type': 'PropertyValue',
              name: 'Energy Justice & Access Pillar (J_just)',
              value: Number(row.j_just.toFixed(4)),
              minValue: 0,
              maxValue: 1,
            },
            {
              '@type': 'PropertyValue',
              name: 'True-Cost Efficiency Pillar (T_tca)',
              value: Number(row.t_tca.toFixed(4)),
              minValue: 0,
              maxValue: 1,
            },
            {
              '@type': 'PropertyValue',
              name: 'Bayesian Harmonized TPES',
              value: Number(row.bayesian_post_ej.toFixed(3)),
              unitText: 'EJ',
              description: `95% credible interval: ${row.bayesian_ci95_low_ej.toFixed(2)}–${row.bayesian_ci95_high_ej.toFixed(2)} EJ (±${row.rel_uncertainty_pct.toFixed(1)}%)`,
            },
          ],
        },
        {
          '@type': 'WebPage',
          '@id': `${canonical}#webpage`,
          url: canonical,
          name: `${row.country_name} (${row.iso3_code}) Energy Security & Sustainability — ExergiaLab`,
          description: desc,
          isPartOf: {
            '@type': 'WebSite',
            name: 'ExergiaLab',
            url: `${origin}/`,
          },
          breadcrumb: {
            '@id': `${canonical}#breadcrumb`,
          },
          mainEntity: {
            '@id': `${canonical}#dataset`,
          },
        },
      ],
    };
  };

  const serveHtml = async (
    req: express.Request,
    res: express.Response,
    countryIso?: string,
    injectBaseHref = false,
    isEmbed = false
  ) => {
    try {
      const templatePath = IS_PROD
        ? path.resolve(ROOT_DIR, 'dist', 'index.html')
        : path.resolve(ROOT_DIR, 'index.html');
      let html = fs.readFileSync(templatePath, 'utf-8');

      if (injectBaseHref && !html.includes('<base ')) {
        html = html.replace('<head>', '<head>\n    <base href="/" />');
      }

      if (countryIso && ISO_REGEX.test(countryIso)) {
        const idx = loadLiveDataIndex();
        const row = idx?.byIso.get(countryIso.toUpperCase());
        if (idx && row) {
          const origin = getBaseOrigin(req);
          const scenarioRaw = typeof req.query.scenario === 'string' ? req.query.scenario : 'baseline';
          const scenario = scenarioRaw in SCENARIO_LABELS ? scenarioRaw : 'baseline';
          const scenarioLabel = SCENARIO_LABELS[scenario];
          const vsRaw = typeof req.query.vs === 'string' && ISO_REGEX.test(req.query.vs) ? req.query.vs.toUpperCase() : '';
          const vsRow = vsRaw ? idx.byIso.get(vsRaw) : undefined;
          const rankDe = idx.deRankByIso.get(row.iso3_code.toUpperCase()) ?? 1;
          const rankSj = idx.sjRankByIso.get(row.iso3_code.toUpperCase()) ?? 1;

          const title = vsRow
            ? `${row.country_name} vs ${vsRow.country_name} Energy Security (DE-ESI & SJ-ESI) — ExergiaLab`
            : `${row.country_name} (${row.iso3_code}) Energy Security & Sustainability — ExergiaLab`;
          const desc = vsRow
            ? `Compare ${row.country_name} (DE-ESI ${row.de_esi.toFixed(3)}, SJ-ESI ${row.sj_esi.toFixed(3)}) vs ${vsRow.country_name} (DE-ESI ${vsRow.de_esi.toFixed(3)}, SJ-ESI ${vsRow.sj_esi.toFixed(3)}) under ${scenarioLabel}.`
            : `${row.country_name} (${row.iso3_code}): DE-ESI ${row.de_esi.toFixed(3)} (#${rankDe}/${idx.bundle.economies.length}), SJ-ESI ${row.sj_esi.toFixed(3)} (#${rankSj}), Bayesian TPES ${row.bayesian_post_ej.toFixed(2)} EJ (±${row.rel_uncertainty_pct.toFixed(1)}%).`;
          const keywords = [
            row.country_name,
            row.iso3_code,
            row.region_group,
            'DE-ESI',
            'SJ-ESI',
            'energy security index',
            'energy sustainability index',
            'exergy MRIO',
            'Bayesian TPES',
            'ExergiaLab',
          ].join(', ');
          const ogImage = `${origin}/og/${encodeURIComponent(row.iso3_code)}.svg?scenario=${encodeURIComponent(scenario)}${vsRaw ? `&vs=${encodeURIComponent(vsRaw)}` : ''}`;
          const ogImageAlt = vsRow
            ? `ExergiaLab head-to-head energy security scorecard comparing ${row.country_name} and ${vsRow.country_name}`
            : `ExergiaLab scorecard for ${row.country_name} (${row.iso3_code}) showing DE-ESI ${row.de_esi.toFixed(3)} and SJ-ESI ${row.sj_esi.toFixed(3)}`;
          const canonicalQuery =
            scenario !== 'baseline'
              ? `?scenario=${encodeURIComponent(scenario)}${vsRow ? `&vs=${encodeURIComponent(vsRow.iso3_code)}` : ''}`
              : vsRow
                ? `?vs=${encodeURIComponent(vsRow.iso3_code)}`
                : '';
          const canonical = `${origin}/country/${encodeURIComponent(row.iso3_code)}${canonicalQuery}`;
          const robotsContent = isEmbed ? 'noindex, follow' : 'index, follow, max-image-preview:large';
          const structuredData = buildCountryStructuredData(
            row,
            rankDe,
            rankSj,
            idx.bundle.economies.length,
            origin,
            canonical,
            scenarioLabel,
            desc
          );

          const metaBlock = `
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(desc)}" />
    <meta name="keywords" content="${escapeHtml(keywords)}" />
    <meta name="robots" content="${robotsContent}" />
    <meta name="author" content="Samuel Asumadu Sarkodie" />
    <meta name="citation_title" content="${escapeHtml(title)}" />
    <meta name="citation_author" content="Sarkodie, Samuel Asumadu" />
    <meta name="citation_doi" content="10.5281/zenodo.24768655" />
    <meta name="DC.title" content="${escapeHtml(title)}" />
    <meta name="DC.identifier" content="https://doi.org/10.5281/zenodo.24768655" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="ExergiaLab" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(desc)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(desc)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    <meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />
    <script id="exergialab-country-jsonld" type="application/ld+json">${safeJsonLd(structuredData)}</script>`;

          html = html
            .replace(/<title>[\s\S]*?<\/title>/i, '')
            .replace(/<meta\s+name="description"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+name="keywords"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+name="robots"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+name="author"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+name="citation_doi"[\s\S]*?\/>/i, '')
            .replace(/<link\s+rel="canonical"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+property="og:type"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+property="og:site_name"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+property="og:title"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+property="og:description"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+property="og:url"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+property="og:image[^"]*"[\s\S]*?\/>/gi, '')
            .replace(/<meta\s+name="twitter:card"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/i, '')
            .replace(/<meta\s+name="twitter:image[^"]*"[\s\S]*?\/>/gi, '')
            .replace('</head>', `${metaBlock}\n  </head>`);
        }
      }

      if (vite) {
        html = await vite.transformIndexHtml(req.originalUrl, html);
      }
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
    } catch (err) {
      if (vite && err instanceof Error) {
        vite.ssrFixStacktrace(err);
      }
      res.status(500).send('Internal server error');
    }
  };

  // Dynamic XML Sitemap exposing all 250 country energy index pages for search crawlers
  app.get('/sitemap.xml', (req, res) => {
    const idx = loadLiveDataIndex();
    if (!idx) {
      res.status(503).send('Databank unavailable');
      return;
    }
    const origin = getBaseOrigin(req);
    const urls = [
      `  <url><loc>${escapeHtml(origin)}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
      ...idx.bundle.economies.map(
        (e) =>
          `  <url><loc>${escapeHtml(`${origin}/country/${encodeURIComponent(e.iso3_code)}`)}</loc><changefreq>monthly</changefreq><priority>${e.is_sovereign_tier === 1 ? '0.8' : '0.6'}</priority></url>`
      ),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(xml);
  });

  app.get('/favicon.ico', (_req, res) => {
    const baseDir = path.resolve(ROOT_DIR, IS_PROD ? 'dist' : 'public');
    const icoPath = path.resolve(baseDir, 'favicon.ico');
    if (fs.existsSync(icoPath)) {
      res.setHeader('Content-Type', 'image/x-icon');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(icoPath);
      return;
    }
    const svgPath = path.resolve(baseDir, 'favicon.svg');
    if (fs.existsSync(svgPath)) {
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(svgPath);
      return;
    }
    res.status(204).end();
  });

  app.get('/country/:iso', (req, res) => {
    void serveHtml(req, res, req.params.iso, true, false);
  });

  app.get('/embed/scorecard/:iso', (req, res) => {
    void serveHtml(req, res, req.params.iso, true, true);
  });

  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/og/')) {
      next();
      return;
    }
    void serveHtml(req, res, undefined, false);
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ExergiaLab server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
