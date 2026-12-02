import { SHOCK_SCENARIOS } from '../data/globalEnergyDataset';
import type {
  ComputedCountryResult,
  ModelParameters,
  MonteCarloCountrySummary,
  RegionGroup,
} from '../types/energy';
import { buildBibtexCitation } from './publicationExport';

export type AcademicWidthPresetId =
  | 'nature_single'
  | 'nature_1_5'
  | 'econometrica_full'
  | 'nature_double'
  | 'monograph_spread';

export interface AcademicWidthPreset {
  id: AcademicWidthPresetId;
  journal: string;
  label: string;
  widthMm: number;
  widthIn: number;
  px300Dpi: number;
  latexWidth: string;
}

export const ACADEMIC_WIDTH_PRESETS: AcademicWidthPreset[] = [
  {
    id: 'nature_single',
    journal: 'Nature / Nature Energy',
    label: 'Single Column (89 mm)',
    widthMm: 89,
    widthIn: 3.5,
    px300Dpi: Math.round((89 / 25.4) * 300), // 1051 px
    latexWidth: '89mm',
  },
  {
    id: 'nature_1_5',
    journal: 'Nature / Science',
    label: '1.5 Column (120 mm)',
    widthMm: 120,
    widthIn: 4.72,
    px300Dpi: Math.round((120 / 25.4) * 300), // 1417 px
    latexWidth: '120mm',
  },
  {
    id: 'econometrica_full',
    journal: 'Econometrica / AER',
    label: 'Full Text Width (152 mm)',
    widthMm: 152,
    widthIn: 5.98,
    px300Dpi: Math.round((152 / 25.4) * 300), // 1795 px
    latexWidth: '152mm',
  },
  {
    id: 'nature_double',
    journal: 'Nature Energy / Joule',
    label: 'Double Column (180 mm)',
    widthMm: 180,
    widthIn: 7.09,
    px300Dpi: Math.round((180 / 25.4) * 300), // 2126 px
    latexWidth: '180mm',
  },
  {
    id: 'monograph_spread',
    journal: 'FT / Policy Monograph',
    label: 'Full Spread (210 mm)',
    widthMm: 210,
    widthIn: 8.27,
    px300Dpi: Math.round((210 / 25.4) * 300), // 2480 px
    latexWidth: '210mm',
  },
];

/**
 * Harmonized Academic Editorial Palette
 * (Nature / Econometrica / Financial Times monograph standard)
 */
export const EDITORIAL_PALETTE = {
  canvas: '#ffffff',
  alabaster: '#f9f8f4',
  alabasterBorder: '#d6d3cb',
  kickerGold: '#9a7332',
  hairlineGold: '#b08d57',
  obsidian: '#0f172a',
  prussianBlue: '#1d4e89',
  emeraldTeal: '#0f766e',
  burnishedGold: '#b07d2b',
  terracotta: '#c86d2d',
  imperialClaret: '#9f1d35',
  velvetPlum: '#6b3fa0',
  slateSubtitle: '#475569',
  slateFooter: '#64748b',
  spineSlate: '#94a3b8',
  gridLight: '#e2e8f0',
  heatRamp: ['#efeae0', '#e5cca3', '#d99252', '#b5383c', '#7a1632', '#3b0a1c'],
} as const;

export const EDITORIAL_REGION_COLORS: Record<Exclude<RegionGroup, 'All'>, string> = {
  Europe: EDITORIAL_PALETTE.prussianBlue,
  Americas: EDITORIAL_PALETTE.emeraldTeal,
  'Asia-Pacific': EDITORIAL_PALETTE.burnishedGold,
  'Africa & MENA': EDITORIAL_PALETTE.imperialClaret,
};

export type EditorialFigureId =
  | 'quadrant_global'
  | 'quadrant_regional_facets'
  | 'pillar_calibration'
  | 'montecarlo_ranks';

export interface RenderedEditorialFigure {
  id: EditorialFigureId;
  shortTitle: string;
  filenameBase: string;
  svg: string;
  widthMm: number;
  heightMm: number;
  px300W: number;
  px300H: number;
  latexCaption: string;
  qualityAudit: EditorialQualityAudit;
}

export interface EditorialQualityAudit {
  pureWhiteCanvas: boolean;
  editorialChromeComplete: boolean;
  zeroCombiningAccents: boolean;
  zeroSnakeCaseLabels: boolean;
  bibtexEmbedded: boolean;
  withinCanvasBounds: boolean;
  allPassed: boolean;
}

export interface EditorialRenderContext {
  activeResults: ComputedCountryResult[];
  allResults: ComputedCountryResult[];
  baselineResults: ComputedCountryResult[] | null;
  mcSummaries: MonteCarloCountrySummary[];
  params: ModelParameters;
  selectedIso: string;
  compareEnabled: boolean;
  baselineLabel: string;
  regionFilter: RegionGroup;
  preset: AcademicWidthPreset;
}

const LANDMARK_ISOS = new Set([
  'DEU', 'NOR', 'USA', 'CHN', 'JPN', 'IND', 'FRA', 'GBR', 'KOR', 'BRA',
  'AUS', 'POL', 'CHL', 'ZAF', 'NGA', 'KEN', 'IDN', 'MAR', 'SAU', 'CAN', 'SGP',
]);

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function medianOf(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function truncateLabel(str: string, maxLen: number): string {
  return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
}

/**
 * Shared Academic Editorial Chrome Frame.
 * Uses explicit vertical layout bands (header band, plot stage, micro-footer) so
 * headers and dividers never collide with axes, legends, or annotations.
 */
function wrapEditorialChrome(opts: {
  preset: AcademicWidthPreset;
  vbW: number;
  plotHeight: number;
  kicker: string;
  title: string;
  subtitle: string;
  sourceLeft: string;
  methodRight: string;
  params: ModelParameters;
  bodySvg: string;
}): { svg: string; vbW: number; vbH: number; heightMm: number; px300W: number; px300H: number } {
  const { preset, vbW, plotHeight, kicker, title, subtitle, sourceLeft, methodRight, params, bodySvg } = opts;

  const isCompact = preset.widthMm <= 100;
  const padX = isCompact ? 30 : 42;
  const headerH = isCompact ? 116 : 128;
  const footerH = isCompact ? 42 : 46;
  const vbH = headerH + plotHeight + footerH;

  const kickerSize = isCompact ? 11.5 : 13.5; // ~8.8 pt at 180mm
  const titleSize = isCompact ? 20 : 26;      // ~17-19 pt serif at 180mm
  const subSize = isCompact ? 12 : 14.2;      // ~9.5 pt sans at 180mm
  const footSize = isCompact ? 9.8 : 11.4;    // ~7.6 pt at 180mm

  const bibtexXml = escXml(buildBibtexCitation(params));
  const heightMm = Number(((vbH / vbW) * preset.widthMm).toFixed(1));
  const px300W = preset.px300Dpi;
  const px300H = Math.round((vbH / vbW) * px300W);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}" height="${vbH}" viewBox="0 0 ${vbW} ${vbH}" style="background:${EDITORIAL_PALETTE.canvas};">
  <metadata>
    <bibtex>${bibtexXml}</bibtex>
    <format journal="${escXml(preset.journal)}" width_mm="${preset.widthMm}" height_mm="${heightMm}" dpi="300" pixels="${px300W}x${px300H}" />
  </metadata>
  <rect x="0" y="0" width="${vbW}" height="${vbH}" fill="${EDITORIAL_PALETTE.canvas}" />

  <!-- Top Editorial Header Band (Explicit vertical band, zero crowding) -->
  <g id="editorial-header">
    <text x="${padX}" y="${isCompact ? 28 : 32}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="${kickerSize}" font-weight="700" letter-spacing="1.6" fill="${EDITORIAL_PALETTE.kickerGold}">${escXml(kicker.toUpperCase())}</text>
    <text x="${padX}" y="${isCompact ? 56 : 65}" font-family="'Georgia', 'DejaVu Serif', serif" font-size="${titleSize}" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">${escXml(title)}</text>
    <line x1="${padX}" y1="${isCompact ? 68 : 78}" x2="${vbW - padX}" y2="${isCompact ? 68 : 78}" stroke="${EDITORIAL_PALETTE.hairlineGold}" stroke-width="1.35" stroke-opacity="0.65" />
    <text x="${padX}" y="${isCompact ? 90 : 102}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="${subSize}" fill="${EDITORIAL_PALETTE.slateSubtitle}">${escXml(subtitle)}</text>
  </g>

  <!-- Main Figure Body Stage -->
  <g id="editorial-body" transform="translate(0, ${headerH})">
    ${bodySvg}
  </g>

  <!-- Bottom Editorial Micro-Footer -->
  <g id="editorial-footer">
    <line x1="${padX}" y1="${vbH - footerH + 8}" x2="${vbW - padX}" y2="${vbH - footerH + 8}" stroke="${EDITORIAL_PALETTE.alabasterBorder}" stroke-width="0.9" />
    <text x="${padX}" y="${vbH - 15}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="${footSize}" fill="${EDITORIAL_PALETTE.slateFooter}">${escXml(sourceLeft)}</text>
    <text x="${vbW - padX}" y="${vbH - 15}" text-anchor="end" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="${footSize}" fill="${EDITORIAL_PALETTE.slateFooter}">${escXml(methodRight)}</text>
  </g>
</svg>`;

  return { svg, vbW, vbH, heightMm, px300W, px300H };
}

export function auditEditorialFigureSvg(svg: string): EditorialQualityAudit {
  const pureWhiteCanvas =
    svg.includes(`fill="${EDITORIAL_PALETTE.canvas}"`) && svg.includes(`background:${EDITORIAL_PALETTE.canvas}`);
  const editorialChromeComplete =
    svg.includes('id="editorial-header"') &&
    svg.includes('id="editorial-footer"') &&
    svg.includes(`stroke="${EDITORIAL_PALETTE.hairlineGold}"`) &&
    svg.includes(`stroke="${EDITORIAL_PALETTE.spineSlate}"`);
  // Check no stray combining diacritics that break rasterizers
  const zeroCombiningAccents = !/[\u0300-\u036f]/.test(svg);
  // Check no raw snake_case variable tokens rendered inside <text> elements
  const textContents = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
  const zeroSnakeCaseLabels = !textContents.some((t) => /\b[a-z]+_[a-z]+\b/.test(t));
  const bibtexEmbedded = svg.includes('<bibtex>') && svg.includes('@dataset{');
  const withinCanvasBounds = !svg.includes('NaN') && !svg.includes('Infinity');

  return {
    pureWhiteCanvas,
    editorialChromeComplete,
    zeroCombiningAccents,
    zeroSnakeCaseLabels,
    bibtexEmbedded,
    withinCanvasBounds,
    allPassed:
      pureWhiteCanvas &&
      editorialChromeComplete &&
      zeroCombiningAccents &&
      zeroSnakeCaseLabels &&
      bibtexEmbedded &&
      withinCanvasBounds,
  };
}

/**
 * FIGURE 1: Active Global Transition Security vs. Sustainability Quadrant
 * (Includes displacement vectors when Compare Scenario is enabled, gold callout pills,
 * white text halos, alabaster 3-metric telemetry card, and crisp white legend frame.)
 */
function renderGlobalQuadrantEditorial(ctx: EditorialRenderContext): RenderedEditorialFigure {
  const { activeResults, baselineResults, params, selectedIso, compareEnabled, baselineLabel, regionFilter, preset } = ctx;
  const vbW = preset.widthMm <= 100 ? 780 : 1080;
  const isCompact = vbW < 900;
  const padX = isCompact ? 30 : 42;
  const plotHeight = isCompact ? 500 : 540;

  const chartL = padX + (isCompact ? 46 : 56);
  const chartR = vbW - padX - 16;
  const chartT = 72;
  const chartB = plotHeight - 54;
  const chartW = chartR - chartL;
  const chartH = chartB - chartT;

  const xMin = 0.25;
  const xMax = 1.0;
  const yMin = 0.25;
  const yMax = 0.95;

  const sx = (v: number) => chartL + ((Math.max(xMin, Math.min(xMax, v)) - xMin) / (xMax - xMin)) * chartW;
  const sy = (v: number) => chartB - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * chartH;

  const isDense = activeResults.length > 36;
  const bubbleR = (tpesEj: number) =>
    isDense
      ? Math.max(4.0, Math.min(13.5, 3.4 + Math.sqrt(Math.max(0.05, tpesEj)) * 0.72))
      : Math.max(6.5, Math.min(16, 5.2 + Math.sqrt(Math.max(0.5, tpesEj)) * 0.88));

  const baselineMap = new Map<string, ComputedCountryResult>();
  if (baselineResults) {
    for (const b of baselineResults) baselineMap.set(b.iso3, b);
  }

  const visibleVectorIsos = new Set<string>();
  if (compareEnabled && baselineResults) {
    if (!isDense) {
      for (const r of activeResults) visibleVectorIsos.add(r.iso3);
    } else {
      visibleVectorIsos.add(selectedIso);
      for (const iso of LANDMARK_ISOS) visibleVectorIsos.add(iso);
      const movers = activeResults
        .map((r) => {
          const b = baselineMap.get(r.iso3);
          return { iso3: r.iso3, d: b ? Math.hypot(r.deEsi - b.deEsi, r.sjEsi - b.sjEsi) : 0 };
        })
        .sort((a, b) => b.d - a.d);
      for (const m of movers.slice(0, 18)) visibleVectorIsos.add(m.iso3);
    }
  }

  // Compute telemetry metrics for warm alabaster card
  const medDe = medianOf(activeResults.map((r) => r.deEsi));
  const medSj = medianOf(activeResults.map((r) => r.sjEsi));
  const frontierLeader = [...activeResults].sort((a, b) => b.deEsi + b.sjEsi - (a.deEsi + a.sjEsi))[0];
  const selectedItem = activeResults.find((r) => r.iso3 === selectedIso) ?? frontierLeader;

  // Axis gridlines & ticks
  const xTicks = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
  const yTicks = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

  const gridAndTicks = [
    ...xTicks.map((t) => {
      const x = sx(t);
      return `
      <line x1="${x.toFixed(1)}" y1="${chartT}" x2="${x.toFixed(1)}" y2="${chartB}" stroke="${EDITORIAL_PALETTE.gridLight}" stroke-width="1.0" />
      <line x1="${x.toFixed(1)}" y1="${chartB}" x2="${x.toFixed(1)}" y2="${chartB + 5}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.2" />
      <text x="${x.toFixed(1)}" y="${chartB + 20}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11.5" fill="${EDITORIAL_PALETTE.slateSubtitle}">${t.toFixed(1)}</text>`;
    }),
    ...yTicks.map((t) => {
      const y = sy(t);
      return `
      <line x1="${chartL}" y1="${y.toFixed(1)}" x2="${chartR}" y2="${y.toFixed(1)}" stroke="${EDITORIAL_PALETTE.gridLight}" stroke-width="1.0" />
      <line x1="${chartL - 5}" y1="${y.toFixed(1)}" x2="${chartL}" y2="${y.toFixed(1)}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.2" />
      <text x="${chartL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11.5" fill="${EDITORIAL_PALETTE.slateSubtitle}">${t.toFixed(1)}</text>`;
    }),
  ].join('');

  // Displacement vectors
  const vectorsSvg =
    compareEnabled && baselineResults
      ? activeResults
          .filter((r) => visibleVectorIsos.has(r.iso3))
          .map((r) => {
            const b = baselineMap.get(r.iso3);
            if (!b) return '';
            const x1 = sx(b.deEsi);
            const y1 = sy(b.sjEsi);
            const x2 = sx(r.deEsi);
            const y2 = sy(r.sjEsi);
            const dist = Math.hypot(x2 - x1, y2 - y1);
            if (dist < 3.5) return '';
            const shrink = Math.max(0, (dist - bubbleR(r.tpesEj) - 3) / dist);
            const ex = x1 + (x2 - x1) * shrink;
            const ey = y1 + (y2 - y1) * shrink;
            const net = r.deEsi - b.deEsi + (r.sjEsi - b.sjEsi);
            const color =
              net > 0.002
                ? EDITORIAL_PALETTE.emeraldTeal
                : net < -0.002
                  ? EDITORIAL_PALETTE.imperialClaret
                  : EDITORIAL_PALETTE.slateFooter;
            const marker =
              net > 0.002 ? 'url(#ed-arrow-gain)' : net < -0.002 ? 'url(#ed-arrow-loss)' : 'url(#ed-arrow-flat)';
            return `
            <circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="${(bubbleR(b.tpesEj) * 0.78).toFixed(1)}" fill="#ffffff" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.3" stroke-dasharray="3 2" />
            <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${color}" stroke-width="${r.iso3 === selectedIso ? '2.4' : '1.5'}" stroke-opacity="${r.iso3 === selectedIso ? '0.95' : '0.72'}" marker-end="${marker}" />`;
          })
          .join('')
      : '';

  // Order points: non-landmarks -> landmarks -> selected
  const ordered = [...activeResults].sort((a, b) => {
    const rank = (r: ComputedCountryResult) =>
      r.iso3 === selectedIso ? 2 : LANDMARK_ISOS.has(r.iso3) ? 1 : 0;
    return rank(a) - rank(b);
  });

  const dotsSvg = ordered
    .map((r) => {
      const cx = sx(r.deEsi);
      const cy = sy(r.sjEsi);
      const rad = bubbleR(r.tpesEj);
      const col = EDITORIAL_REGION_COLORS[r.regionGroup];
      const isSel = r.iso3 === selectedIso;
      const showLabel = !isDense || isSel || LANDMARK_ISOS.has(r.iso3);

      return `
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="${isSel ? '#ffffff' : col}" fill-opacity="${isSel ? '1' : isDense ? '0.72' : '0.86'}" stroke="${isSel ? col : '#ffffff'}" stroke-width="${isSel ? '2.6' : isDense ? '0.9' : '1.5'}" />
      ${isSel ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad + 4.5).toFixed(1)}" fill="none" stroke="${EDITORIAL_PALETTE.obsidian}" stroke-width="1.2" stroke-dasharray="3 2" />` : ''}
      ${
        showLabel
          ? `<text x="${(cx + rad + 4).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="${isSel ? '11.5' : '10'}" font-weight="${isSel ? '700' : '600'}" fill="${isSel ? EDITORIAL_PALETTE.obsidian : EDITORIAL_PALETTE.slateSubtitle}" paint-order="stroke" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round">${escXml(r.iso3)}</text>`
          : ''
      }`;
    })
    .join('');

  // White-bordered antique-gold callout pill in empty top-left plot whitespace pointing to Frontier Leader
  let calloutSvg = '';
  if (frontierLeader) {
    const lx = sx(frontierLeader.deEsi);
    const ly = sy(frontierLeader.sjEsi);
    const pillX = chartL + 14;
    const pillY = chartT + 14;
    const pillW = isCompact ? 176 : 210;
    const pillH = 42;
    calloutSvg = `
      <line x1="${pillX + pillW}" y1="${pillY + pillH / 2}" x2="${(lx - 10).toFixed(1)}" y2="${(ly - 2).toFixed(1)}" stroke="${EDITORIAL_PALETTE.hairlineGold}" stroke-width="1.15" marker-end="url(#ed-arrow-gold)" />
      <rect x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="4" fill="#ffffff" stroke="${EDITORIAL_PALETTE.hairlineGold}" stroke-width="1.1" />
      <text x="${pillX + 10}" y="${pillY + 16}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10.2" font-weight="700" fill="${EDITORIAL_PALETTE.kickerGold}">FRONTIER LEADER</text>
      <text x="${pillX + 10}" y="${pillY + 32}" font-family="'Georgia', 'DejaVu Serif', serif" font-size="11.5" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">${escXml(truncateLabel(frontierLeader.name, 16))} (${frontierLeader.deEsi.toFixed(2)}, ${frontierLeader.sjEsi.toFixed(2)})</text>`;
  }

  // Warm Alabaster 3-Metric Telemetry Card docked cleanly inside lower-right whitespace
  const kpiW = isCompact ? 228 : 272;
  const kpiH = 54;
  const kpiX = chartR - kpiW - 10;
  const kpiY = chartB - kpiH - 10;
  const kpiColW = kpiW / 3;
  const alabasterCardSvg = `
    <g id="alabaster-kpi-card">
      <rect x="${kpiX}" y="${kpiY}" width="${kpiW}" height="${kpiH}" rx="4" fill="${EDITORIAL_PALETTE.alabaster}" stroke="${EDITORIAL_PALETTE.alabasterBorder}" stroke-width="1.0" />
      <line x1="${kpiX + kpiColW}" y1="${kpiY + 8}" x2="${kpiX + kpiColW}" y2="${kpiY + kpiH - 8}" stroke="${EDITORIAL_PALETTE.alabasterBorder}" stroke-width="0.8" />
      <line x1="${kpiX + kpiColW * 2}" y1="${kpiY + 8}" x2="${kpiX + kpiColW * 2}" y2="${kpiY + kpiH - 8}" stroke="${EDITORIAL_PALETTE.alabasterBorder}" stroke-width="0.8" />
      <text x="${kpiX + kpiColW * 0.5}" y="${kpiY + 18}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="9.5" fill="${EDITORIAL_PALETTE.slateFooter}">Sample N</text>
      <text x="${kpiX + kpiColW * 0.5}" y="${kpiY + 40}" text-anchor="middle" font-family="'Georgia', 'DejaVu Serif', serif" font-size="15" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">${activeResults.length}</text>
      <text x="${kpiX + kpiColW * 1.5}" y="${kpiY + 18}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="9.5" fill="${EDITORIAL_PALETTE.slateFooter}">Median DE</text>
      <text x="${kpiX + kpiColW * 1.5}" y="${kpiY + 40}" text-anchor="middle" font-family="'Georgia', 'DejaVu Serif', serif" font-size="15" font-weight="700" fill="${EDITORIAL_PALETTE.prussianBlue}">${medDe.toFixed(3)}</text>
      <text x="${kpiX + kpiColW * 2.5}" y="${kpiY + 18}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="9.5" fill="${EDITORIAL_PALETTE.slateFooter}">Median SJ</text>
      <text x="${kpiX + kpiColW * 2.5}" y="${kpiY + 40}" text-anchor="middle" font-family="'Georgia', 'DejaVu Serif', serif" font-size="15" font-weight="700" fill="${EDITORIAL_PALETTE.emeraldTeal}">${medSj.toFixed(3)}</text>
    </g>`;

  // Unified horizontal top-center legend in crisp white box with #d6d3cb hairline frame
  const regions: Exclude<RegionGroup, 'All'>[] = ['Europe', 'Americas', 'Asia-Pacific', 'Africa & MENA'];
  const legW = isCompact ? 450 : 510;
  const legX = (vbW - legW) / 2;
  const legY = 30;
  const legendItems = regions
    .map((rg, idx) => {
      const ix = legX + 18 + idx * (legW / 4);
      return `
      <circle cx="${ix}" cy="${legY + 14}" r="4.5" fill="${EDITORIAL_REGION_COLORS[rg]}" />
      <text x="${ix + 10}" y="${legY + 18}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11" fill="${EDITORIAL_PALETTE.obsidian}">${escXml(rg)}</text>`;
    })
    .join('');

  const bodySvg = `
    <defs>
      <marker id="ed-arrow-gain" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
        <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${EDITORIAL_PALETTE.emeraldTeal}" />
      </marker>
      <marker id="ed-arrow-loss" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
        <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${EDITORIAL_PALETTE.imperialClaret}" />
      </marker>
      <marker id="ed-arrow-flat" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
        <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${EDITORIAL_PALETTE.slateFooter}" />
      </marker>
      <marker id="ed-arrow-gold" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
        <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${EDITORIAL_PALETTE.hairlineGold}" />
      </marker>
    </defs>

    <!-- Panel A Serif Title -->
    <text x="${padX}" y="18" font-family="'Georgia', 'DejaVu Serif', serif" font-size="${isCompact ? '13.5' : '16'}" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">A. Dual-Era Security vs. Sustainability Frontier${compareEnabled ? ' (Displacement Trajectories)' : ''}</text>

    <!-- Unified Crisp White Legend Box (#d6d3cb frame) -->
    <rect x="${legX}" y="${legY}" width="${legW}" height="28" rx="3" fill="#ffffff" stroke="${EDITORIAL_PALETTE.alabasterBorder}" stroke-width="0.95" />
    ${legendItems}

    <!-- Subtle Light Gridlines (zorder=0) -->
    ${gridAndTicks}

    <!-- Reference Frontier Thresholds -->
    <line x1="${sx(0.65).toFixed(1)}" y1="${chartT}" x2="${sx(0.65).toFixed(1)}" y2="${chartB}" stroke="${EDITORIAL_PALETTE.hairlineGold}" stroke-width="1.15" stroke-dasharray="5 4" stroke-opacity="0.8" />
    <line x1="${chartL}" y1="${sy(0.6).toFixed(1)}" x2="${chartR}" y2="${sy(0.6).toFixed(1)}" stroke="${EDITORIAL_PALETTE.hairlineGold}" stroke-width="1.15" stroke-dasharray="5 4" stroke-opacity="0.8" />
    <text x="${chartR - 8}" y="${chartT + 16}" text-anchor="end" font-family="'Georgia', 'DejaVu Serif', serif" font-style="italic" font-size="11" fill="${EDITORIAL_PALETTE.kickerGold}" paint-order="stroke" stroke="#ffffff" stroke-width="3">Secure &amp; Sustainable Frontier</text>
    <text x="${chartL + 8}" y="${chartB - 10}" text-anchor="start" font-family="'Georgia', 'DejaVu Serif', serif" font-style="italic" font-size="11" fill="${EDITORIAL_PALETTE.slateFooter}" paint-order="stroke" stroke="#ffffff" stroke-width="3">Dual Vulnerability Zone</text>

    <!-- Spines: Left and Bottom ONLY (#94a3b8, lw=0.85pt) -->
    <line x1="${chartL}" y1="${chartT}" x2="${chartL}" y2="${chartB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.4" />
    <line x1="${chartL}" y1="${chartB}" x2="${chartR}" y2="${chartB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.4" />

    <!-- Vectors & Data Markers -->
    ${vectorsSvg}
    ${dotsSvg}

    <!-- Callout Pill & Alabaster KPI Card -->
    ${calloutSvg}
    ${alabasterCardSvg}

    <!-- Clean Axis Titles -->
    <text x="${(chartL + chartR) / 2}" y="${plotHeight - 10}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="12.5" font-weight="600" fill="${EDITORIAL_PALETTE.obsidian}">Dual-Era Energy Security Index (DE-ESI, 0–1 scale)</text>
    <text x="${padX + 14}" y="${(chartT + chartB) / 2}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="12.5" font-weight="600" fill="${EDITORIAL_PALETTE.obsidian}" transform="rotate(-90 ${padX + 14} ${(chartT + chartB) / 2})">Safe &amp; Just Sustainability Index (SJ-ESI, 0–1 scale)</text>
  `;

  const scenarioLabel = SHOCK_SCENARIOS[params.shockScenario].shortLabel;
  const wrapped = wrapEditorialChrome({
    preset,
    vbW,
    plotHeight,
    kicker: `EXERGIALAB  ·  ${regionFilter === 'All' ? 'GLOBAL TRANSITION QUADRANT' : `${regionFilter.toUpperCase()} REGIONAL QUADRANT`}`,
    title: compareEnabled
      ? `Policy Shock Displacement Vectors (${scenarioLabel})`
      : 'Dual-Era Energy Security & Sustainability Frontier',
    subtitle: compareEnabled
      ? `Arrows trace N=${activeResults.length} territories from ${baselineLabel} to ${scenarioLabel} · Selected: ${selectedItem?.name ?? selectedIso} · Bubble area ∝ TPES (EJ)`
      : `Harmonized 2025 benchmark across N=${activeResults.length} territories · Weights w=(${params.w1Fossil.toFixed(1)}, ${params.w2Mineral.toFixed(1)}, ${params.w3Flex.toFixed(1)}) · SCC $${params.sccUsdPerTonne}/tCO2`,
    sourceLeft: 'Source: ExergiaLab Open Databank (Ember, UNCTAD, UN Comtrade, ERA5, World Bank WDI).',
    methodRight: `Geometric non-compensatory index · ${preset.widthMm} mm`,
    params,
    bodySvg,
  });

  return {
    id: 'quadrant_global',
    shortTitle: 'Fig. 1 — Global Quadrant',
    filenameBase: `fig1_exergialab_quadrant_${params.shockScenario}_${preset.widthMm}mm`,
    svg: wrapped.svg,
    widthMm: preset.widthMm,
    heightMm: wrapped.heightMm,
    px300W: wrapped.px300W,
    px300H: wrapped.px300H,
    latexCaption: `Dual-Era Energy Security (DE-ESI) versus Safe \\& Just Energy Sustainability (SJ-ESI) across $N=${activeResults.length}$ territories under the ${scenarioLabel} calibration ($w=(${params.w1Fossil.toFixed(1)}, ${params.w2Mineral.toFixed(1)}, ${params.w3Flex.toFixed(1)})$, $\\text{SCC}=\\$${params.sccUsdPerTonne}/\\text{tCO}_2$).`,
    qualityAudit: auditEditorialFigureSvg(wrapped.svg),
  };
}

/**
 * FIGURE 2: 2x2 Regional Small-Multiples Quadrant Facets (Panels A, B, C, D)
 */
function renderRegionalFacetsEditorial(ctx: EditorialRenderContext): RenderedEditorialFigure {
  const { allResults, baselineResults, params, selectedIso, compareEnabled, preset } = ctx;
  const vbW = preset.widthMm <= 100 ? 780 : 1080;
  const isCompact = vbW < 900;
  const padX = isCompact ? 30 : 42;
  const plotHeight = isCompact ? 540 : 590;

  const regions: { key: Exclude<RegionGroup, 'All'>; letter: string }[] = [
    { key: 'Europe', letter: 'A' },
    { key: 'Americas', letter: 'B' },
    { key: 'Asia-Pacific', letter: 'C' },
    { key: 'Africa & MENA', letter: 'D' },
  ];

  const baselineMap = new Map<string, ComputedCountryResult>();
  if (baselineResults) {
    for (const b of baselineResults) baselineMap.set(b.iso3, b);
  }

  const gapX = 48;
  const gapY = 58;
  const topOffset = 14;
  const cellW = (vbW - padX * 2 - gapX) / 2;
  const cellH = (plotHeight - topOffset - gapY - 36) / 2;

  const panelsSvg = regions
    .map((reg, idx) => {
      const colIdx = idx % 2;
      const rowIdx = Math.floor(idx / 2);
      const px = padX + colIdx * (cellW + gapX);
      const py = topOffset + rowIdx * (cellH + gapY);

      const subL = px + 40;
      const subR = px + cellW - 10;
      const subT = py + 26;
      const subB = py + cellH - 22;
      const subW = subR - subL;
      const subH = subB - subT;

      const subset = allResults.filter((r) => r.regionGroup === reg.key);
      const medDe = medianOf(subset.map((r) => r.deEsi));
      const medSj = medianOf(subset.map((r) => r.sjEsi));
      const color = EDITORIAL_REGION_COLORS[reg.key];

      const sx = (v: number) => subL + ((Math.max(0.25, Math.min(1.0, v)) - 0.25) / 0.75) * subW;
      const sy = (v: number) => subB - ((Math.max(0.25, Math.min(0.95, v)) - 0.25) / 0.7) * subH;

      const xTicks = [0.3, 0.5, 0.7, 0.9];
      const yTicks = [0.3, 0.5, 0.7, 0.9];

      const grid = [
        ...xTicks.map((t) => {
          const x = sx(t);
          return `<line x1="${x.toFixed(1)}" y1="${subT}" x2="${x.toFixed(1)}" y2="${subB}" stroke="${EDITORIAL_PALETTE.gridLight}" stroke-width="0.9" />
          <text x="${x.toFixed(1)}" y="${subB + 15}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10" fill="${EDITORIAL_PALETTE.slateSubtitle}">${t.toFixed(1)}</text>`;
        }),
        ...yTicks.map((t) => {
          const y = sy(t);
          return `<line x1="${subL}" y1="${y.toFixed(1)}" x2="${subR}" y2="${y.toFixed(1)}" stroke="${EDITORIAL_PALETTE.gridLight}" stroke-width="0.9" />
          <text x="${subL - 7}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10" fill="${EDITORIAL_PALETTE.slateSubtitle}">${t.toFixed(1)}</text>`;
        }),
      ].join('');

      const vecs =
        compareEnabled && baselineResults
          ? subset
              .filter((r) => r.iso3 === selectedIso || LANDMARK_ISOS.has(r.iso3))
              .map((r) => {
                const b = baselineMap.get(r.iso3);
                if (!b) return '';
                const x1 = sx(b.deEsi);
                const y1 = sy(b.sjEsi);
                const x2 = sx(r.deEsi);
                const y2 = sy(r.sjEsi);
                if (Math.hypot(x2 - x1, y2 - y1) < 2.5) return '';
                return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="1.3" stroke-opacity="0.7" />`;
              })
              .join('')
          : '';

      const pts = subset
        .map((r) => {
          const cx = sx(r.deEsi);
          const cy = sy(r.sjEsi);
          const isSel = r.iso3 === selectedIso;
          const isLand = LANDMARK_ISOS.has(r.iso3);
          const rad = isSel ? 5.8 : isLand ? 4.8 : 3.2;
          return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad}" fill="${isSel ? '#ffffff' : color}" fill-opacity="${isSel ? '1' : isLand ? '0.88' : '0.52'}" stroke="${isSel ? EDITORIAL_PALETTE.obsidian : '#ffffff'}" stroke-width="${isSel ? '2.2' : '0.8'}" />
          ${
            isSel || isLand
              ? `<text x="${(cx + rad + 3).toFixed(1)}" y="${(cy + 3).toFixed(1)}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="9.2" font-weight="${isSel ? '700' : '600'}" fill="${EDITORIAL_PALETTE.obsidian}" paint-order="stroke" stroke="#ffffff" stroke-width="3">${escXml(r.iso3)}</text>`
              : ''
          }`;
        })
        .join('');

      return `
      <g id="facet-${reg.letter}">
        <text x="${subL}" y="${py + 14}" font-family="'Georgia', 'DejaVu Serif', serif" font-size="13.5" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">${reg.letter}. ${escXml(reg.key)}</text>
        <text x="${subR}" y="${py + 14}" text-anchor="end" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10.2" fill="${EDITORIAL_PALETTE.slateFooter}">N=${subset.length} · Med DE ${medDe.toFixed(2)} · SJ ${medSj.toFixed(2)}</text>
        ${grid}
        <line x1="${sx(0.65).toFixed(1)}" y1="${subT}" x2="${sx(0.65).toFixed(1)}" y2="${subB}" stroke="${EDITORIAL_PALETTE.hairlineGold}" stroke-width="1.0" stroke-dasharray="4 3" stroke-opacity="0.7" />
        <line x1="${subL}" y1="${sy(0.6).toFixed(1)}" x2="${subR}" y2="${sy(0.6).toFixed(1)}" stroke="${EDITORIAL_PALETTE.hairlineGold}" stroke-width="1.0" stroke-dasharray="4 3" stroke-opacity="0.7" />
        <line x1="${subL}" y1="${subT}" x2="${subL}" y2="${subB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.25" />
        <line x1="${subL}" y1="${subB}" x2="${subR}" y2="${subB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.25" />
        ${vecs}
        ${pts}
      </g>`;
    })
    .join('');

  const bodySvg = `
    ${panelsSvg}
    <text x="${vbW / 2}" y="${plotHeight - 8}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="12" font-weight="600" fill="${EDITORIAL_PALETTE.obsidian}">Dual-Era Energy Security Index (DE-ESI) — Shared Axes Across Macro-Regions</text>
  `;

  const scenarioLabel = SHOCK_SCENARIOS[params.shockScenario].shortLabel;
  const wrapped = wrapEditorialChrome({
    preset,
    vbW,
    plotHeight,
    kicker: 'EXERGIALAB  ·  REGIONAL DISTRIBUTION FACETS',
    title: 'Macro-Regional Security & Sustainability Facets (A–D)',
    subtitle: `Small-multiples decomposition of all N=${allResults.length} ISO-3166 territories on identical axes · Gold dashed lines mark frontier thresholds (0.65, 0.60)`,
    sourceLeft: 'Source: ExergiaLab Open Databank (2025 Harmonized Panel).',
    methodRight: `Scenario: ${scenarioLabel} · ${preset.widthMm} mm`,
    params,
    bodySvg,
  });

  return {
    id: 'quadrant_regional_facets',
    shortTitle: 'Fig. 2 — Regional 2×2 Facets',
    filenameBase: `fig2_exergialab_regional_facets_${params.shockScenario}_${preset.widthMm}mm`,
    svg: wrapped.svg,
    widthMm: preset.widthMm,
    heightMm: wrapped.heightMm,
    px300W: wrapped.px300W,
    px300H: wrapped.px300H,
    latexCaption: `Regional small-multiples decomposition (Panels A–D) of DE-ESI and SJ-ESI across all $N=${allResults.length}$ ISO-3166 countries and territories under the ${scenarioLabel} calibration.`,
    qualityAudit: auditEditorialFigureSvg(wrapped.svg),
  };
}

/**
 * FIGURE 3: Multi-Panel 6-Pillar Calibration & Policy Shock / Fossil-Mineral Gap
 * (Unified horizontal top-center legend below header, human-readable two-line tick labels)
 */
function renderPillarAndShockEditorial(ctx: EditorialRenderContext): RenderedEditorialFigure {
  const { activeResults, baselineResults, params, selectedIso, compareEnabled, preset } = ctx;
  const vbW = preset.widthMm <= 100 ? 780 : 1080;
  const isCompact = vbW < 900;
  const padX = isCompact ? 30 : 42;
  const plotHeight = isCompact ? 460 : 490;

  const sel = activeResults.find((r) => r.iso3 === selectedIso) ?? activeResults[0];
  const baseMap = new Map<string, ComputedCountryResult>();
  if (baselineResults) {
    for (const b of baselineResults) baseMap.set(b.iso3, b);
  }
  const selBase = compareEnabled ? baseMap.get(sel.iso3) ?? null : null;

  // Compute global medians for reference series
  const globalMed = {
    sFossil: medianOf(activeResults.map((r) => r.sFossil)),
    sMineral: medianOf(activeResults.map((r) => r.sMineral)),
    sFlex: medianOf(activeResults.map((r) => r.sFlex)),
    eSafe: medianOf(activeResults.map((r) => r.eSafe)),
    jJust: medianOf(activeResults.map((r) => r.jJust)),
    tTca: medianOf(activeResults.map((r) => r.tTca)),
  };

  const pillars: { l1: string; l2: string; val: number; ref: number }[] = [
    { l1: 'Fossil', l2: 'Security', val: sel.sFossil * 100, ref: (selBase ? selBase.sFossil : globalMed.sFossil) * 100 },
    { l1: 'Mineral', l2: 'Security', val: sel.sMineral * 100, ref: (selBase ? selBase.sMineral : globalMed.sMineral) * 100 },
    { l1: 'Grid', l2: 'Flexibility', val: sel.sFlex * 100, ref: (selBase ? selBase.sFlex : globalMed.sFlex) * 100 },
    { l1: 'Safe', l2: 'Boundary', val: sel.eSafe * 100, ref: (selBase ? selBase.eSafe : globalMed.eSafe) * 100 },
    { l1: 'Energy', l2: 'Justice', val: sel.jJust * 100, ref: (selBase ? selBase.jJust : globalMed.jJust) * 100 },
    { l1: 'True-Cost', l2: 'Efficiency', val: sel.tTca * 100, ref: (selBase ? selBase.tTca : globalMed.tTca) * 100 },
  ];

  // Unified top-center horizontal legend below header
  const legW = 470;
  const legX = (vbW - legW) / 2;
  const legY = 8;
  const legendSvg = `
    <rect x="${legX}" y="${legY}" width="${legW}" height="28" rx="3" fill="#ffffff" stroke="${EDITORIAL_PALETTE.alabasterBorder}" stroke-width="0.95" />
    <rect x="${legX + 18}" y="${legY + 9}" width="12" height="10" rx="1.5" fill="${EDITORIAL_PALETTE.prussianBlue}" />
    <text x="${legX + 36}" y="${legY + 18}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11" fill="${EDITORIAL_PALETTE.obsidian}">${escXml(truncateLabel(sel.name, 14))} (Active)</text>
    <rect x="${legX + 180}" y="${legY + 9}" width="12" height="10" rx="1.5" fill="${EDITORIAL_PALETTE.terracotta}" />
    <text x="${legX + 198}" y="${legY + 18}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11" fill="${EDITORIAL_PALETTE.obsidian}">${selBase ? 'Pinned Baseline' : 'Global Median'}</text>
    <rect x="${legX + 324}" y="${legY + 9}" width="12" height="10" rx="1.5" fill="${EDITORIAL_PALETTE.emeraldTeal}" />
    <text x="${legX + 342}" y="${legY + 18}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11" fill="${EDITORIAL_PALETTE.obsidian}">${compareEnabled ? 'SJ-ESI Shift' : 'Positive Gap'}</text>
  `;

  // Split into Panel A (Left) & Panel B (Right)
  const splitGap = 52;
  const halfW = (vbW - padX * 2 - splitGap) / 2;
  const aL = padX + 44;
  const aR = padX + halfW;
  const aT = 76;
  const aB = plotHeight - 54;
  const aW = aR - aL;
  const aH = aB - aT;

  const syA = (v: number) => aB - (Math.max(0, Math.min(100, v)) / 100) * aH;
  const slotW = aW / pillars.length;
  const barW = Math.min(22, slotW * 0.34);

  const panelA = `
    <text x="${padX}" y="60" font-family="'Georgia', 'DejaVu Serif', serif" font-size="14" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">A. Six-Pillar Calibration (${escXml(sel.iso3)})</text>
    ${[0, 25, 50, 75, 100]
      .map((t) => {
        const y = syA(t);
        return `<line x1="${aL}" y1="${y.toFixed(1)}" x2="${aR}" y2="${y.toFixed(1)}" stroke="${EDITORIAL_PALETTE.gridLight}" stroke-width="0.95" />
        <text x="${aL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10.5" fill="${EDITORIAL_PALETTE.slateSubtitle}">${t}</text>`;
      })
      .join('')}
    ${pillars
      .map((p, idx) => {
        const cx = aL + slotW * (idx + 0.5);
        const yVal = syA(p.val);
        const yRef = syA(p.ref);
        return `
        <rect x="${(cx - barW - 1.5).toFixed(1)}" y="${yVal.toFixed(1)}" width="${barW.toFixed(1)}" height="${(aB - yVal).toFixed(1)}" rx="2" fill="${EDITORIAL_PALETTE.prussianBlue}" />
        <rect x="${(cx + 1.5).toFixed(1)}" y="${yRef.toFixed(1)}" width="${barW.toFixed(1)}" height="${(aB - yRef).toFixed(1)}" rx="2" fill="${EDITORIAL_PALETTE.terracotta}" fill-opacity="0.82" />
        <text x="${cx.toFixed(1)}" y="${aB + 16}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10" fill="${EDITORIAL_PALETTE.obsidian}">${escXml(p.l1)}</text>
        <text x="${cx.toFixed(1)}" y="${aB + 29}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10" fill="${EDITORIAL_PALETTE.slateSubtitle}">${escXml(p.l2)}</text>`;
      })
      .join('')}
    <line x1="${aL}" y1="${aT}" x2="${aL}" y2="${aB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.35" />
    <line x1="${aL}" y1="${aB}" x2="${aR}" y2="${aB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.35" />
  `;

  // Panel B: Top 10 Differential Movers (Compare Mode) OR Top 10 Fossil-Mineral Gaps (Baseline)
  const bL = padX + halfW + splitGap + 52;
  const bR = vbW - padX - 12;
  const bT = aT;
  const bB = aB;
  const bW = bR - bL;
  const bH = bB - bT;

  const rightRows = (
    compareEnabled && baselineResults
      ? activeResults
          .map((r) => {
            const base = baseMap.get(r.iso3);
            const dDe = base ? (r.deEsi - base.deEsi) * 100 : 0;
            const dSj = base ? (r.sjEsi - base.sjEsi) * 100 : 0;
            return { iso3: r.iso3, name: r.name, v1: dDe, v2: dSj, sortKey: Math.max(Math.abs(dDe), Math.abs(dSj)) };
          })
          .sort((a, b) => b.sortKey - a.sortKey)
      : activeResults
          .map((r) => ({
            iso3: r.iso3,
            name: r.name,
            v1: r.fossilMineralGap * 100,
            v2: 0,
            sortKey: Math.abs(r.fossilMineralGap),
          }))
          .sort((a, b) => b.sortKey - a.sortKey)
  ).slice(0, 10);

  const maxAbs = Math.max(5, ...rightRows.map((r) => Math.max(Math.abs(r.v1), Math.abs(r.v2))));
  const zeroX = bL + bW * 0.5;
  const sxB = (val: number) => zeroX + (val / maxAbs) * (bW * 0.45);
  const rowStep = bH / Math.max(1, rightRows.length);

  const panelB = `
    <text x="${padX + halfW + splitGap}" y="60" font-family="'Georgia', 'DejaVu Serif', serif" font-size="14" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">${compareEnabled ? 'B. Top 10 Policy Shock Shifts (Index pts)' : 'B. Largest Fossil–Mineral Security Gaps (pts)'}</text>
    ${[-maxAbs, -maxAbs / 2, 0, maxAbs / 2, maxAbs]
      .map((t) => {
        const x = sxB(t);
        return `<line x1="${x.toFixed(1)}" y1="${bT}" x2="${x.toFixed(1)}" y2="${bB}" stroke="${t === 0 ? EDITORIAL_PALETTE.spineSlate : EDITORIAL_PALETTE.gridLight}" stroke-width="${t === 0 ? '1.3' : '0.9'}" />
        <text x="${x.toFixed(1)}" y="${bB + 17}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10" fill="${EDITORIAL_PALETTE.slateSubtitle}">${t >= 0 ? '+' : ''}${t.toFixed(0)}</text>`;
      })
      .join('')}
    ${rightRows
      .map((row, idx) => {
        const cy = bT + rowStep * (idx + 0.5);
        const xVal = sxB(row.v1);
        const barX = Math.min(zeroX, xVal);
        const w1 = Math.max(2, Math.abs(xVal - zeroX));
        const fill1 = row.v1 >= 0 ? EDITORIAL_PALETTE.emeraldTeal : EDITORIAL_PALETTE.imperialClaret;
        return `
        <text x="${bL - 8}" y="${(cy + 4).toFixed(1)}" text-anchor="end" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10.5" font-weight="${row.iso3 === selectedIso ? '700' : '500'}" fill="${EDITORIAL_PALETTE.obsidian}">${escXml(row.iso3)}</text>
        <rect x="${barX.toFixed(1)}" y="${(cy - 6).toFixed(1)}" width="${w1.toFixed(1)}" height="12" rx="1.5" fill="${fill1}" />`;
      })
      .join('')}
    <line x1="${bL}" y1="${bB}" x2="${bR}" y2="${bB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.35" />
  `;

  const bodySvg = `${legendSvg}${panelA}${panelB}`;
  const scenarioLabel = SHOCK_SCENARIOS[params.shockScenario].shortLabel;

  const wrapped = wrapEditorialChrome({
    preset,
    vbW,
    plotHeight,
    kicker: 'EXERGIALAB  ·  STRUCTURAL PILLAR & SHOCK DIAGNOSTICS',
    title: `Six-Pillar Decomposition (${sel.name}) & Asymmetric Exposure`,
    subtitle: compareEnabled
      ? `Normalized 0–100 sub-indices and top counterfactual shifts under ${scenarioLabel} (Active minus Pinned Baseline)`
      : `Normalized 0–100 sub-indices vs. global median and top fossil-minus-mineral security gaps (percentage points)`,
    sourceLeft: 'Source: ExergiaLab Open Databank (2025 Calibration).',
    methodRight: `SCC $${params.sccUsdPerTonne}/tCO2 · ${preset.widthMm} mm`,
    params,
    bodySvg,
  });

  return {
    id: 'pillar_calibration',
    shortTitle: 'Fig. 3 — 6-Pillar & Shock Panels',
    filenameBase: `fig3_exergialab_pillars_${sel.iso3}_${params.shockScenario}_${preset.widthMm}mm`,
    svg: wrapped.svg,
    widthMm: preset.widthMm,
    heightMm: wrapped.heightMm,
    px300W: wrapped.px300W,
    px300H: wrapped.px300H,
    latexCaption: `Six-pillar structural calibration for ${sel.name} (${sel.iso3}) alongside asymmetric cross-country ${compareEnabled ? 'policy shock shifts' : 'fossil-versus-mineral security gaps'} (${scenarioLabel}).`,
    qualityAudit: auditEditorialFigureSvg(wrapped.svg),
  };
}

/**
 * FIGURE 4: Monte Carlo 95% Rank Confidence Intervals (Top 18 + Selected)
 */
function renderMonteCarloEditorial(ctx: EditorialRenderContext): RenderedEditorialFigure {
  const { mcSummaries, params, selectedIso, preset } = ctx;
  const vbW = preset.widthMm <= 100 ? 780 : 1080;
  const isCompact = vbW < 900;
  const padX = isCompact ? 30 : 42;

  const sorted = [...mcSummaries].sort(
    (a, b) => a.deRankMedian - b.deRankMedian || b.deEsiMean - a.deEsiMean
  );
  const topList = sorted.slice(0, 18);
  const selItem = sorted.find((m) => m.iso3 === selectedIso);
  const rows =
    selItem && !topList.some((m) => m.iso3 === selectedIso) ? [...topList, selItem] : topList;

  const maxRank = Math.max(1, mcSummaries.length);
  const rowH = 24;
  const chartT = 46;
  const chartB = chartT + rows.length * rowH;
  const plotHeight = chartB + 46;

  const chartL = padX + (isCompact ? 132 : 168);
  const chartR = vbW - padX - (isCompact ? 116 : 138);
  const chartW = chartR - chartL;

  const sx = (rk: number) =>
    maxRank <= 1 ? chartL + chartW / 2 : chartL + ((rk - 1) / (maxRank - 1)) * chartW;

  const step = maxRank > 150 ? 25 : maxRank > 60 ? 10 : 5;
  const ticks = [1];
  for (let r = step; r < maxRank; r += step) ticks.push(r);
  if (ticks[ticks.length - 1] !== maxRank) ticks.push(maxRank);

  const gridSvg = ticks
    .map((rk) => {
      const x = sx(rk);
      return `<line x1="${x.toFixed(1)}" y1="${chartT}" x2="${x.toFixed(1)}" y2="${chartB}" stroke="${EDITORIAL_PALETTE.gridLight}" stroke-width="0.95" />
      <text x="${x.toFixed(1)}" y="${chartB + 17}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10.5" fill="${EDITORIAL_PALETTE.slateSubtitle}">#${rk}</text>`;
    })
    .join('');

  const rowsSvg = rows
    .map((m, idx) => {
      const y = chartT + idx * rowH + rowH / 2;
      const isSel = m.iso3 === selectedIso;
      return `
      ${
        isSel
          ? `<rect x="${padX}" y="${(y - rowH / 2 + 1).toFixed(1)}" width="${vbW - padX * 2}" height="${rowH - 2}" rx="3" fill="${EDITORIAL_PALETTE.alabaster}" stroke="${EDITORIAL_PALETTE.alabasterBorder}" stroke-width="0.8" />`
          : ''
      }
      <text x="${chartL - 12}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11" font-weight="${isSel ? '700' : '500'}" fill="${EDITORIAL_PALETTE.obsidian}">${escXml(truncateLabel(m.name, 20))} (${escXml(m.iso3)})</text>
      <line x1="${sx(m.deRankLow95).toFixed(1)}" y1="${y.toFixed(1)}" x2="${sx(m.deRankHigh95).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${EDITORIAL_PALETTE.prussianBlue}" stroke-width="1.6" stroke-opacity="0.65" />
      <line x1="${sx(m.deRankLow95).toFixed(1)}" y1="${(y - 4.5).toFixed(1)}" x2="${sx(m.deRankLow95).toFixed(1)}" y2="${(y + 4.5).toFixed(1)}" stroke="${EDITORIAL_PALETTE.prussianBlue}" stroke-width="1.4" />
      <line x1="${sx(m.deRankHigh95).toFixed(1)}" y1="${(y - 4.5).toFixed(1)}" x2="${sx(m.deRankHigh95).toFixed(1)}" y2="${(y + 4.5).toFixed(1)}" stroke="${EDITORIAL_PALETTE.prussianBlue}" stroke-width="1.4" />
      <rect x="${sx(m.deRankIqrLow).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="${Math.max(4, sx(m.deRankIqrHigh) - sx(m.deRankIqrLow)).toFixed(1)}" height="10" rx="2" fill="${EDITORIAL_PALETTE.prussianBlue}" fill-opacity="0.24" />
      <circle cx="${sx(m.deRankMedian).toFixed(1)}" cy="${y.toFixed(1)}" r="4.3" fill="#ffffff" stroke="${EDITORIAL_PALETTE.prussianBlue}" stroke-width="2.1" />
      <text x="${chartR + 12}" y="${(y + 4).toFixed(1)}" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="10.5" fill="${EDITORIAL_PALETTE.slateSubtitle}">#${m.deRankMedian} [${m.deRankLow95}–${m.deRankHigh95}] · ${m.deEsiMean.toFixed(2)}</text>`;
    })
    .join('');

  const bodySvg = `
    <text x="${padX}" y="22" font-family="'Georgia', 'DejaVu Serif', serif" font-size="14.5" font-weight="700" fill="${EDITORIAL_PALETTE.obsidian}">A. Dual-Era Energy Security (DE-ESI) 95% Rank Confidence Intervals</text>
    ${gridSvg}
    <line x1="${chartL}" y1="${chartT}" x2="${chartL}" y2="${chartB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.35" />
    <line x1="${chartL}" y1="${chartB}" x2="${chartR}" y2="${chartB}" stroke="${EDITORIAL_PALETTE.spineSlate}" stroke-width="1.35" />
    ${rowsSvg}
    <text x="${(chartL + chartR) / 2}" y="${plotHeight - 8}" text-anchor="middle" font-family="'Segoe UI', 'Public Sans', 'DejaVu Sans', sans-serif" font-size="11.5" font-weight="600" fill="${EDITORIAL_PALETTE.obsidian}">Global Rank Position out of ${maxRank} (White-Centered Marker = Median · Band = 50% IQR · Whiskers = 95% CI)</text>
  `;

  const scenarioLabel = SHOCK_SCENARIOS[params.shockScenario].shortLabel;
  const wrapped = wrapEditorialChrome({
    preset,
    vbW,
    plotHeight,
    kicker: 'EXERGIALAB  ·  MONTE CARLO UNCERTAINTY PROPAGATION',
    title: 'Rank Stability Under Bayesian & Supply-Chain Uncertainty',
    subtitle: `N=250 Monte Carlo draws propagating Bayesian energy-balance variance, mineral chokepoint volatility, and SAIDI dispersion · Top leaders + ${selectedIso}`,
    sourceLeft: 'Source: ExergiaLab Monte Carlo Sensitivity Engine (2025).',
    methodRight: `Scenario: ${scenarioLabel} · ${preset.widthMm} mm`,
    params,
    bodySvg,
  });

  return {
    id: 'montecarlo_ranks',
    shortTitle: 'Fig. 4 — Monte Carlo Rank CI',
    filenameBase: `fig4_exergialab_mc_rank_ci_${params.shockScenario}_${preset.widthMm}mm`,
    svg: wrapped.svg,
    widthMm: preset.widthMm,
    heightMm: wrapped.heightMm,
    px300W: wrapped.px300W,
    px300H: wrapped.px300H,
    latexCaption: `Monte Carlo sensitivity fan chart ($N=250$ draws) showing median DE-ESI rank, 50\\% interquartile range, and 95\\% confidence intervals across $N=${maxRank}$ territories (${scenarioLabel}).`,
    qualityAudit: auditEditorialFigureSvg(wrapped.svg),
  };
}

export function renderAllEditorialFigures(ctx: EditorialRenderContext): RenderedEditorialFigure[] {
  return [
    renderGlobalQuadrantEditorial(ctx),
    renderRegionalFacetsEditorial(ctx),
    renderPillarAndShockEditorial(ctx),
    renderMonteCarloEditorial(ctx),
  ];
}

export function buildLatexFigureSnippet(
  fig: RenderedEditorialFigure,
  preset: AcademicWidthPreset,
  params: ModelParameters
): string {
  const citeKey = `exergialab_2026_${params.shockScenario}`;
  return `\\begin{figure}[htbp]
  \\centering
  \\includegraphics[width=${preset.latexWidth}]{figures/${fig.filenameBase}_300dpi.png}
  \\caption{${fig.latexCaption} Source: \\cite{${citeKey}}.}
  \\label{fig:${fig.id}_${params.shockScenario}}
\\end{figure}`;
}
